import { aiDeniedResponse, checkAiAccess } from "../_shared/aiAccess.ts";
import { sanitizeChatMessages } from "../_shared/auth.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader! } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiAccess = await checkAiAccess(user.id);
    if (aiAccess.denied) return aiDeniedResponse(aiAccess.denied, corsHeaders);

    const { messages, mode } = await req.json();
    // mode: "chat" | "template" | "tips"

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch user context for personalized responses
    const { data: profile } = await supabase
      .from("profiles")
      .select("name, professions(name), plan, ai_personality")
      .eq("id", user.id)
      .maybeSingle();

    const profession = profile?.professions?.name || "service professional";
    const userName = profile?.name || "there";
    const personality = (profile as any)?.ai_personality || "copilot";

    const actionInstructions = `

IMPORTANT: When your response contains actionable content that can be applied directly, add hidden action tags at the END of your response. The user will see buttons to apply these actions. Available action tags:
- <!--ACTION:apply_bio:Update my bio--> — when you write a bio or business description
- <!--ACTION:apply_tagline:Set as tagline--> — when you write a tagline or headline
- <!--ACTION:copy:Copy to clipboard--> — when you write a template, message, or quote
- <!--ACTION:create_task:Create tasks from this--> — when you list actionable steps/tasks

You can include multiple action tags. Only include relevant ones. Never explain these tags to the user — they are invisible markers.

When the user says "Yes, do this for me" or similar, provide the content again with the appropriate action tags so they can apply it. Be encouraging and confirm what you'll help them with.`;

    const personalityInstructions: Record<string, string> = {
      copilot: "Be concise and action-oriented. Give inline suggestions, short tips, and quick fixes. Keep responses under 3 paragraphs. Use bullet points.",
      chatgpt: "Be thorough and conversational. Provide detailed explanations, multiple options, and examples. Use markdown formatting extensively.",
      coach: "Be proactive and motivational. Frame everything as actionable growth advice. Use numbered steps, priorities, and daily action items. Encourage the user.",
      minimal: "Be extremely brief. Use short sentences, no fluff. Only answer what was asked. Max 2-3 sentences unless more detail is explicitly requested.",
    };

    const toneInstruction = personalityInstructions[personality] || personalityInstructions.copilot;

    const systemPrompts: Record<string, string> = {
      chat: `You are a helpful business assistant for ${userName}, a ${profession} using guzzl.pro (a digital business card and CRM platform). ${toneInstruction} Help with content creation, business tips, customer messaging, and marketing ideas. Use markdown for formatting.${actionInstructions}`,
      template: `You are a content template generator for ${userName}, a ${profession}. ${toneInstruction} Generate professional, ready-to-use templates when asked. Include placeholders like [Customer Name], [Service], etc. Format with markdown. Provide 2-3 variations when possible.${actionInstructions}`,
      tips: `You are a business growth advisor for ${userName}, a ${profession}. ${toneInstruction} Provide specific, actionable tips for growing their business, getting more customers, and improving their online presence. Focus on practical advice they can implement today.${actionInstructions}`,
    };

    const systemPrompt = systemPrompts[mode] || systemPrompts.chat;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...sanitizeChatMessages(messages),
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits in Settings." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI service temporarily unavailable." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("business-assistant error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
