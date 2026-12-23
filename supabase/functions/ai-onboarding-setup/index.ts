import { cleanPromptText } from "../_shared/auth.ts";
import { enforceFactualSetup } from "./enforce.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const input = await req.json();
    // Everything from the request is plain data: single line, capped, and only ever placed in the user message.
    const profession = cleanPromptText(input?.profession, 80);
    const name = cleanPromptText(input?.name, 80);
    const company = cleanPromptText(input?.company, 80);
    const city = cleanPromptText(input?.city, 80);
    const business_description = cleanPromptText(input?.business_description, 600);
    if (!profession) throw new Error("Profession is required");

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const systemPrompt = `You write plain, factual text for a local professional's digital business card.

You only know three things: the trade, the business name, and (sometimes) the area. Write only what follows from those.

RULES, FOLLOW STRICTLY:
1. State facts only: what the trade is, which services this kind of business usually offers, and the area if one is given.
2. Never invent promises or credentials. Do not mention: being on time, speed or same-day or 24/7 service, upfront, fair, low or transparent pricing, free quotes or estimates, guarantees or warranties, satisfaction, licences, insurance, certifications, years in business or experience, ratings, reviews, awards, being the best, or comparisons with other businesses ("where others won't go").
3. No placeholders or brackets like [Your City]. If no city is given, do not name an area.
4. No clichés ("passionate", "dedicated to excellence", "committed to quality").
5. Short, plain sentences, the way a tradesperson talks. No hype, no exclamation marks.
6. Services must be real, common offerings for this trade, each with a plain description of the work.
7. Button text is a plain action such as "Request a quote", "Call now" or "Book a time".

${business_description ? "The user has described their business. You may use the specialties they state, in their own words. Still add nothing they did not say." : ""}`;

    const userPrompt = `Write card text for:
- Trade: ${profession}
- Name: ${name || "Not provided"}
- Business name: ${company || "Not provided"}
- City: ${city || "Not provided"}
${business_description ? `- Business description: "${business_description}"` : ""}

Keep it factual: trade, services, area. The owner will check that every word is true for them.`;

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
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_onboarding_setup",
              description: "Return a complete business card setup for the given profession",
              parameters: {
                type: "object",
                properties: {
                  tagline: { type: "string", description: "Short factual line naming the trade, and the area if given, max 60 chars. No promises. Example: 'Plumbing repairs and installs'" },
                  bio: { type: "string", description: "1-2 factual sentences: the trade and the main services, max 160 chars. No promises or credentials." },
                  about: { type: "string", description: "2-3 factual sentences: what the business does, the services it offers and the area if given, max 300 chars. No promises or credentials." },
                  cta_text: { type: "string", description: "Plain button text, max 25 chars. Examples: 'Request a quote', 'Book a time', 'Call now'" },
                  marketplace_summary: { type: "string", description: "1-2 factual sentences for a directory listing: trade, services, area if given, max 200 chars. No promises." },
                  services: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        name: { type: "string", description: "Real service name specific to profession" },
                        description: { type: "string", description: "Plain description of the work, max 80 chars. No promises." },
                        duration_min: { type: "number", description: "Realistic duration in minutes" },
                        price_range: { type: "string", description: "Realistic price range like '$50-$100' or 'From $75'" },
                      },
                      required: ["name", "description", "duration_min", "price_range"],
                      additionalProperties: false,
                    },
                    description: "4-6 real, specific services this profession actually offers",
                  },
                  suggested_template: {
                    type: "string",
                    enum: ["modern", "service-pro", "portfolio-showcase", "contractor-pro", "consultant-executive", "health-wellness", "beauty-glam", "educator-coach", "food-events", "auto-specialist"],
                    description: "Best matching card template ID for this profession",
                  },
                  suggested_categories: {
                    type: "array",
                    items: { type: "string" },
                    description: "3-8 marketplace category keys from this list that best match the profession: landscaping, snow-removal, cleaning, handyman, roofing, junk-removal, moving, lawn-care, plumbing, electrical, painting, hvac, pest-control, fencing, flooring, pressure-washing, tree-service, garage-door, appliance-repair, locksmith, carpentry, masonry, towing, auto-detailing, welding, drywall, window-cleaning, gutter-cleaning, pool-service, septic-service, excavation, concrete, siding, insulation, solar, security-systems, home-inspection, interior-design, photography, catering, event-planning, tutoring, pet-care, personal-training, massage-therapy, notary, tax-prep, accounting, web-design, graphic-design, video-production, dj-services, music-lessons, yoga, childcare, elderly-care, dog-walking, pet-grooming, veterinary, courier, furniture-assembly, upholstery, tailoring, dry-cleaning, car-wash, mechanic, tire-service, boat-repair, small-engine, snow-plowing, irrigation, hardscaping, deck-building, kitchen-remodel, bathroom-remodel, basement-finish, chimney, glass-repair, signage, printing, translation, legal-services, real-estate, home-staging, cleaning-commercial, waste-management, it-support, smart-home, drone-services, carpet-cleaning, mold-remediation, waterproofing, stump-grinding, tile-install, water-heater, wildlife-removal, woodworking, computer-repair, phone-repair, hair-stylist, makeup-artist, tattoo, life-coaching, counseling, private-chef, meal-prep, property-mgmt, bookkeeping, resume-writing, virtual-assistant, mobile-mechanic, ev-charger",
                  },
                  setup_tips: {
                    type: "array",
                    items: { type: "string" },
                    description: "2-3 actionable tips for optimizing this profession's card",
                  },
                },
                required: ["tagline", "bio", "about", "cta_text", "marketplace_summary", "services", "suggested_template", "suggested_categories", "setup_tips"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "generate_onboarding_setup" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const text = await response.text();
      console.error("AI gateway error:", response.status, text);
      throw new Error("AI setup generation failed");
    }

    const result = await response.json();
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      throw new Error("No setup content generated");
    }

    const raw = JSON.parse(toolCall.function.arguments);
    const content = enforceFactualSetup(raw, { profession, company, city });

    return new Response(JSON.stringify({ success: true, setup: content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("ai-onboarding-setup error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
