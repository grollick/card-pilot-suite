import { z } from 'npm:zod@3';
import { createHmac } from 'node:crypto';
import { GatewayError, streamResponse } from 'npm:@lovable.dev/ai-gateway@0.4.1';
import type {} from '../_shared/ai-gateway/models.d.ts';
import { db, json, corsHeaders, activeUser } from '../_shared/push/server.ts';
import { sanitizeChatMessages } from '../_shared/auth.ts';
import { EXAMPLE_CARD_CODE, EXAMPLE_CARD_MESSAGE } from '../_shared/demoAccounts.ts';
import {
  RECEPTIONIST_LIMITS, defaultGreeting, firstNameOf, quickQuestions, receptionistSettingsOf,
  type ReceptionistMode,
} from './shared.ts';
import {
  RECEPTIONIST_MODEL, RECEPTIONIST_RULES, REPLY_SCHEMA, buildCardFacts, buildModelInput, cleanVisitorMessage,
  finishReply, offTopicReply, savedTurns, transcriptText, unavailableReply, type CardFacts, type ChatTurn, type ReceptionistReply,
} from './logic.ts';

/**
 * AI receptionist on a public card. No login: everything the assistant knows is loaded here, on the
 * server, from the card id. Nothing about the card is taken from the browser, and only this pro's
 * own data is ever read. The chat itself is kept on the server too, so a visitor cannot rewrite
 * what the assistant said.
 */

const Status = z.object({ action: z.literal('status'), cardId: z.string().uuid() });
const Chat = z.object({
  action: z.literal('chat'), cardId: z.string().uuid(), chatId: z.string().uuid().nullish(),
  message: z.string().trim().min(1).max(RECEPTIONIST_LIMITS.messageChars),
  // "Test your assistant" in the card editor: the signed-in owner only, nothing saved or counted.
  test: z.boolean().optional(),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(1200) })).max(40).optional(),
});
const Lead = z.object({
  action: z.literal('lead'), cardId: z.string().uuid(), chatId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255).nullish().or(z.literal('')),
  phone: z.string().trim().max(40).nullish(),
  question: z.string().trim().max(1000).default(''),
  website: z.string().max(200).optional(),
  elapsedMs: z.number().optional(),
});

type Loaded = {
  card: { id: string; user_id: string };
  owner: { id: string; handle: string | null; is_demo: boolean };
  mode: ReceptionistMode;
  greeting: string;
  suggestions: string[];
  facts: CardFacts;
};

/** Loads one card and only its owner's data. Returns null when there is no such card to answer for. */
async function loadCard(client: any, cardId: string, viewerId: string | null): Promise<Loaded | null> {
  const { data: card } = await client.from('cards')
    .select('id,user_id,status,is_primary,theme_json,sections_json,company,profession_id').eq('id', cardId).maybeSingle();
  if (!card) return null;
  const isOwner = viewerId === card.user_id;
  const { data: owner } = await client.from('profiles')
    .select('id,name,company,handle,city,service_area,bio,phone,profession_id,is_demo,is_suspended').eq('id', card.user_id).maybeSingle();
  if (!owner || owner.is_suspended) return null;
  if (!isOwner) {
    // The public only ever reaches a card the public can see.
    if (card.status !== 'published') return null;
    if (!card.is_primary) {
      const { data: extra } = await client.rpc('extra_card_is_public', { p_card_id: card.id });
      if (extra !== true) return null;
    }
  }
  const settings = receptionistSettingsOf(card.theme_json);
  const uid = owner.id;
  const [cap, usage, services, hours, duty, business, trust, profession] = await Promise.all([
    client.rpc('receptionist_cap', { p_user_id: uid }),
    client.rpc('receptionist_month_usage', { p_user_id: uid }),
    client.from('booking_services').select('id,name,price,duration_min,description').eq('user_id', uid).eq('active', true).order('name').limit(30),
    client.from('availability_rules').select('day_of_week,start_time,end_time').eq('user_id', uid).limit(60),
    client.from('estimate_duty_status').select('is_on_duty').eq('user_id', uid).maybeSingle(),
    client.from('businesses').select('id').eq('owner_user_id', uid).limit(1).maybeSingle(),
    client.rpc('get_card_trust', { p_user_id: uid }),
    client.from('professions').select('name').eq('id', card.profession_id || owner.profession_id || '00000000-0000-0000-0000-000000000000').maybeSingle(),
  ]);
  const areas = business.data?.id
    ? (await client.from('service_areas').select('city,region,radius_km').eq('business_id', business.data.id).limit(12)).data ?? []
    : [];
  const sections: any[] = Array.isArray(card.sections_json) ? card.sections_json : [];
  const on = (id: string) => sections.find((s) => s?.id === id && s?.enabled);
  const listed = Array.isArray(on('services')?.content?.items) ? on('services').content.items : [];
  const hourRows = hours.data ?? [];
  const canBook = hourRows.length > 0 && !!on('booking') && (services.data ?? []).length > 0;
  const facts = buildCardFacts({
    name: owner.name, business: card.company || owner.company, trade: profession.data?.name ?? null,
    city: owner.city, serviceArea: owner.service_area,
    areas: areas.map((a: any) => ({ city: a.city, region: a.region, radiusKm: a.radius_km })),
    bio: owner.bio, about: on('about')?.content?.text ?? null,
    bookable: (services.data ?? []).map((s: any) => ({ id: s.id, name: s.name, price: s.price == null ? null : Number(s.price), durationMin: s.duration_min, description: s.description })),
    listed: listed.map((s: any) => ({ name: String(s?.name ?? ''), description: s?.description ?? null, price: s?.price ?? null })),
    hours: hourRows.map((h: any) => ({ day: h.day_of_week, start: h.start_time, end: h.end_time })),
    canBook, onDuty: !!duty.data?.is_on_duty, hasPhone: !!owner.phone,
    trust: (trust.data ?? null) as any, notes: settings.notes,
  });
  const allowance = typeof cap.data === 'number' ? cap.data : 0;
  const used = Number((usage.data as any)?.conversations ?? 0);
  // Free (allowance 0) or switched off: nothing. Allowance used up: a plain message form, never a broken chat.
  const mode: ReceptionistMode = !settings.enabled || allowance <= 0 ? 'off' : used >= allowance ? 'message' : 'chat';
  const first = firstNameOf(owner.name);
  const names = [...(services.data ?? []).map((s: any) => s.name), ...listed.map((s: any) => String(s?.name ?? ''))].filter(Boolean);
  return {
    card: { id: card.id, user_id: card.user_id },
    owner: { id: owner.id, handle: owner.handle, is_demo: !!owner.is_demo },
    mode, greeting: settings.greeting || defaultGreeting(first), suggestions: quickQuestions(names), facts,
  };
}

/** A scrambled copy of the visitor's network address. The address itself is never stored. */
function visitorHash(req: Request): string {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'unknown';
  return createHmac('sha256', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!).update('receptionist:' + ip).digest('hex');
}

/** True when this visitor has used the hour's messages. Otherwise counts this one. */
async function overVisitorLimit(client: any, req: Request, cardId: string): Promise<boolean> {
  const hash = visitorHash(req);
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await client.from('receptionist_hits').select('id', { count: 'exact', head: true }).eq('visitor_hash', hash).gte('created_at', since);
  if ((count ?? 0) >= RECEPTIONIST_LIMITS.visitorMessagesPerHour) return true;
  await client.from('receptionist_hits').insert({ visitor_hash: hash, card_id: cardId });
  return false;
}

/** Asks the model. Any failure gives the "leave your details" reply: the chat never breaks. */
async function ask(facts: CardFacts, turns: ChatTurn[], message: string): Promise<ReceptionistReply> {
  try {
    const stream = await streamResponse({
      model: RECEPTIONIST_MODEL,
      instructions: RECEPTIONIST_RULES,
      input: buildModelInput(facts, turns, message),
      reasoning: { effort: 'low' },
      text: { format: { type: 'json_schema', name: 'receptionist_reply', strict: true, schema: REPLY_SCHEMA as unknown as Record<string, unknown> } },
    });
    let text = '';
    let completed = false;
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') text += event.delta;
      else if (event.type === 'response.completed') completed = true;
    }
    // Only a finished answer is used; a cut-off or filtered one is dropped.
    return completed ? finishReply(text, facts, message) : unavailableReply(facts, message);
  } catch (err) {
    if (err instanceof GatewayError) console.error('card-receptionist gateway error', { code: err.code, status: err.httpStatus, remote: err.remote?.code, ids: err.ids });
    else console.error('card-receptionist error', err instanceof Error ? err.message : err);
    // A message the AI service refuses is answered as off-topic, and never retried.
    if (err instanceof GatewayError && err.remote?.code === 'content_filter') return offTopicReply(facts, message);
    return unavailableReply(facts, message);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  try {
    const client = db();

    if (body?.action === 'status') {
      const p = Status.safeParse(body);
      if (!p.success) return json({ error: p.error.flatten().fieldErrors }, 400);
      const loaded = await loadCard(client, p.data.cardId, null);
      if (!loaded || loaded.owner.is_demo || loaded.mode === 'off') return json({ mode: 'off' });
      return json({
        mode: loaded.mode,
        greeting: loaded.mode === 'chat' ? loaded.greeting : null,
        suggestions: loaded.mode === 'chat' ? loaded.suggestions : [],
        actions: loaded.facts.available,
      });
    }

    if (body?.action === 'chat') {
      const p = Chat.safeParse(body);
      if (!p.success) return json({ error: p.error.flatten().fieldErrors }, 400);
      const message = cleanVisitorMessage(p.data.message);
      if (!message) return json({ error: { message: ['Type a question first.'] } }, 400);

      if (p.data.test) {
        const user = await activeUser(req, client);
        if (!user) return json({ error: 'Please sign in again.' }, 401);
        const loaded = await loadCard(client, p.data.cardId, user.id);
        if (!loaded || loaded.card.user_id !== user.id) return json({ error: 'Card not found' }, 404);
        const { data: cap } = await client.rpc('receptionist_cap', { p_user_id: user.id });
        if (!(typeof cap === 'number' && cap > 0)) return json({ error: 'The AI assistant is part of the Pro plan and above.', code: 'PLAN_REQUIRED' }, 403);
        // The owner's own preview: their earlier lines are passed as quoted reference, never as the assistant's words.
        const earlier = (p.data.history ?? []).slice(-(RECEPTIONIST_LIMITS.messagesPerChat * 2));
        if (earlier.filter((t) => t.role === 'user').length >= RECEPTIONIST_LIMITS.messagesPerChat) return json({ code: 'chat_full', reply: 'That is the end of this test chat. Start a new one to keep testing.', actions: [], serviceId: null });
        const quoted = sanitizeChatMessages([...earlier, { role: 'user', content: message }], 40, 1200);
        const turns = quoted.slice(0, -1) as ChatTurn[];
        return json({ ...(await ask(loaded.facts, turns, message)), test: true });
      }

      const loaded = await loadCard(client, p.data.cardId, null);
      if (!loaded || loaded.mode === 'off') return json({ error: 'Card not found', mode: 'off' }, 404);
      if (loaded.owner.is_demo) return json({ error: EXAMPLE_CARD_MESSAGE, code: EXAMPLE_CARD_CODE }, 403);
      if (await overVisitorLimit(client, req, loaded.card.id)) {
        return json({ code: 'slow_down', error: 'That is a lot of messages. Try again in a little while, or leave your details.' }, 429);
      }

      let chat: { id: string; transcript: unknown; visitor_messages: number } | null = null;
      if (p.data.chatId) {
        const { data } = await client.from('receptionist_chats').select('id,transcript,visitor_messages')
          .eq('id', p.data.chatId).eq('card_id', loaded.card.id).maybeSingle();
        chat = data ?? null;
      }
      if (!chat) {
        // A new chat uses one of the month's conversations; at the cap the card falls back to a message form.
        if (loaded.mode !== 'chat') return json({ mode: 'message' });
        const { data: id, error } = await client.rpc('receptionist_open_chat', { p_card_id: loaded.card.id });
        if (error) throw new Error(error.message);
        if (!id) return json({ mode: 'message' });
        chat = { id: id as string, transcript: [], visitor_messages: 0 };
      }
      if (chat.visitor_messages >= RECEPTIONIST_LIMITS.messagesPerChat) {
        return json({ chatId: chat.id, code: 'chat_full', left: 0, ...unavailableReply(loaded.facts, message), reply: `That's as far as I can help in this chat. Leave your details and ${loaded.facts.firstName} will get back to you.` });
      }
      const turns = savedTurns(chat.transcript);
      const answer = await ask(loaded.facts, turns, message);
      const now = new Date().toISOString();
      const used = chat.visitor_messages + 1;
      await client.from('receptionist_chats').update({
        transcript: [...turns, { role: 'user', content: message, at: now }, { role: 'assistant', content: answer.reply, at: now }],
        visitor_messages: used, updated_at: now,
      }).eq('id', chat.id);
      return json({ chatId: chat.id, ...answer, left: Math.max(0, RECEPTIONIST_LIMITS.messagesPerChat - used) });
    }

    if (body?.action === 'lead') {
      const p = Lead.safeParse(body);
      if (!p.success) return json({ error: 'Please check your contact details.', fields: p.error.flatten().fieldErrors }, 400);
      const input = p.data;
      const email = input.email ? input.email : null;
      const phone = input.phone ? input.phone : null;
      if (!email && !phone) return json({ error: 'Add a phone number or an email so they can reach you.' }, 400);
      // A filled hidden field or an instant submit is a robot: answer as if it worked, save nothing.
      if (input.website || (typeof input.elapsedMs === 'number' && input.elapsedMs < 2000)) return json({ ok: true });
      const loaded = await loadCard(client, input.cardId, null);
      if (!loaded || loaded.mode === 'off') return json({ error: 'Card not found' }, 404);
      if (loaded.owner.is_demo) return json({ error: EXAMPLE_CARD_MESSAGE, code: EXAMPLE_CARD_CODE }, 403);
      if (await overVisitorLimit(client, req, loaded.card.id)) {
        return json({ code: 'slow_down', error: 'Please try again in a little while.' }, 429);
      }
      const { data: chat } = await client.from('receptionist_chats').select('id,transcript,lead_id')
        .eq('id', input.chatId).eq('card_id', loaded.card.id).maybeSingle();
      if (!chat) return json({ error: 'This chat has ended. Please start again.' }, 404);
      const chatText = transcriptText(savedTurns(chat.transcript));
      const description = [input.question ? `Question: ${input.question}` : '', chatText ? `Chat with the AI assistant:\n${chatText}` : '']
        .filter(Boolean).join('\n\n').slice(0, 9500);
      const { data: result, error } = await client.rpc('capture_lead', {
        p_owner_id: loaded.owner.id, p_name: input.name, p_email: email, p_phone: phone,
        p_source: 'ai_assistant', p_activity_type: 'ai_assistant_lead', p_activity_title: 'Question through your AI assistant',
        p_activity_description: description || null, p_meta_json: { receptionist_chat_id: chat.id }, p_handle: loaded.owner.handle,
      });
      if (error || !(result as any)?.lead_id) {
        console.error('card-receptionist lead failed', error?.message);
        return json({ error: "We couldn't save your details. Please try again." }, 400);
      }
      // Keeps the chat (it is now part of a lead) and links it for the pro.
      if (!chat.lead_id) await client.from('receptionist_chats').update({ lead_id: (result as any).lead_id }).eq('id', chat.id);
      return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('card-receptionist failed', err instanceof Error ? err.message : err);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
