import { z } from 'npm:zod@3';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { db, json, corsHeaders } from '../_shared/push/server.ts';
import { EXAMPLE_CARD_CODE, EXAMPLE_CARD_MESSAGE } from '../_shared/demoAccounts.ts';
import { REVIEW_LIMITS, REVIEW_TRIGGER, firstNameOf, reviewPageFor, reviewSettingsOf } from '../_shared/reviewBooster.ts';
import { askIdFromToken, processReviewAsks } from '../_shared/reviewRequests.ts';
import { recordReminderConsent } from '../_shared/customerExtras.ts';

/**
 * The pro's public review page (guzzl.pro/review/{handle}). No login.
 *
 * No review gating: what the page shows is worked out from the pro's own details only
 * (reviewPageFor), so every customer sees the same options in the same order. The link token
 * from the email is used for one thing: counting that the page was opened and which button was
 * tapped. It never changes what is shown, and nothing about the customer is sent back.
 */

const handle = z.string().trim().min(1).max(100);
const token = z.string().max(120).nullish();
const Page = z.object({ action: z.literal('page'), handle, token });
const Click = z.object({ action: z.literal('click'), handle, token, kind: z.enum(['google', 'card', 'facebook']) });
const Message = z.object({
  action: z.literal('message'), handle, token,
  name: z.string().trim().max(REVIEW_LIMITS.nameChars).nullish(),
  email: z.string().trim().email().max(255).nullish().or(z.literal('')),
  phone: z.string().trim().max(50).nullish(),
  message: z.string().trim().min(1).max(REVIEW_LIMITS.privateMessageChars),
  // The customer's own tick on "Send me reminders". Only an explicit true is ever saved.
  remindMe: z.boolean().optional(),
  website: z.string().max(200).optional(), elapsedMs: z.number().optional(),
});
// The reminders box on its own, for a customer who came from their email link.
const Consent = z.object({ action: z.literal('consent'), handle, token: z.string().max(120) });

type Pro = { id: string; name: string | null; company: string | null; handle: string; is_demo: boolean; review_settings: unknown };

/** The pro behind a handle, only when their card is one the public can see. */
async function loadPro(client: any, rawHandle: string): Promise<Pro | null> {
  const { data: pro } = await client.from('profiles').select('id,name,company,handle,is_demo,is_suspended,review_settings').eq('handle', rawHandle.toLowerCase()).maybeSingle();
  if (!pro || pro.is_suspended) return null;
  const { data: live } = await client.rpc('account_has_public_card', { p_user_id: pro.id });
  return live === true ? { ...pro, is_demo: !!pro.is_demo } : null;
}

/** The queued ask a link token names, only when it belongs to this pro. */
async function askFor(client: any, pro: Pro, rawToken: unknown) {
  const id = askIdFromToken(rawToken);
  if (!id) return null;
  const { data } = await client.from('scheduled_followups').select('id,user_id,lead_id,recipient_name,recipient_email,opened_at,review_clicks')
    .eq('id', id).eq('user_id', pro.id).eq('trigger_type', REVIEW_TRIGGER).maybeSingle();
  return data as null | { id: string; user_id: string; lead_id: string | null; recipient_name: string | null; recipient_email: string | null; opened_at: string | null; review_clicks: Record<string, string> | null };
}

/** A scrambled copy of the visitor's network address. The address itself is never stored. */
async function overVisitorLimit(client: any, req: Request, proId: string): Promise<boolean> {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'unknown';
  const hash = createHmac('sha256', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!).update('reviewpage:' + ip).digest('hex');
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await client.from('receptionist_hits').select('id', { count: 'exact', head: true }).eq('visitor_hash', hash).gte('created_at', since);
  if ((count ?? 0) >= REVIEW_LIMITS.visitorPerHour) return true;
  const { data: card } = await client.from('cards').select('id').eq('user_id', proId).eq('is_primary', true).maybeSingle();
  if (card) await client.from('receptionist_hits').insert({ visitor_hash: hash, card_id: card.id });
  return false;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  try {
    const client = db();

    if (body?.action === 'process') {
      // The hourly check (called by the server only): sends the review requests that are due and the one reminder.
      const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const bearer = new TextEncoder().encode((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
      const expected = new TextEncoder().encode(key);
      const fromServer = bearer.length === expected.length && timingSafeEqual(bearer, expected);
      if (!fromServer) {
        const failure = authenticateCronRequest(req);
        if (failure) return json({ error: 'Not allowed' }, 401);
      }
      return json({ ok: true, ...(await processReviewAsks(client)) });
    }

    if (body?.action === 'page') {
      const p = Page.safeParse(body);
      if (!p.success) return json({ found: false });
      const pro = await loadPro(client, p.data.handle);
      if (!pro) return json({ found: false });
      const settings = reviewSettingsOf(pro.review_settings);
      const business = (pro.company || pro.name || '').trim() || pro.handle;
      // The same for every visitor: only the pro's own details go in.
      const page = reviewPageFor({
        business, firstName: firstNameOf(pro.name) || business, handle: pro.handle,
        googleUrl: settings.googleUrl, facebookUrl: settings.facebookUrl,
      });
      const ask = await askFor(client, pro, p.data.token);
      if (ask && !ask.opened_at) await client.from('scheduled_followups').update({ opened_at: new Date().toISOString() }).eq('id', ask.id).is('opened_at', null);
      return json({ found: true, business, example: pro.is_demo, ...page });
    }

    if (body?.action === 'click') {
      const p = Click.safeParse(body);
      if (!p.success) return json({ ok: true });
      const pro = await loadPro(client, p.data.handle);
      const ask = pro ? await askFor(client, pro, p.data.token) : null;
      if (ask && !(ask.review_clicks || {})[p.data.kind]) {
        await client.from('scheduled_followups').update({ review_clicks: { ...(ask.review_clicks || {}), [p.data.kind]: new Date().toISOString() } }).eq('id', ask.id);
      }
      return json({ ok: true });
    }

    if (body?.action === 'message') {
      const p = Message.safeParse(body);
      if (!p.success) return json({ error: 'Please write your message.' }, 400);
      const input = p.data;
      const pro = await loadPro(client, input.handle);
      if (!pro) return json({ error: 'Page not found' }, 404);
      if (pro.is_demo) return json({ error: EXAMPLE_CARD_MESSAGE, code: EXAMPLE_CARD_CODE }, 403);
      // A filled hidden field or an instant submit is a robot: it is told all is well and nothing is saved.
      if (input.website || (typeof input.elapsedMs === 'number' && input.elapsedMs < 2000)) return json({ ok: true });
      const ask = await askFor(client, pro, input.token);
      // From the email link the pro already knows who is writing; from the plain link the customer says who they are.
      const name = (ask?.recipient_name || input.name || '').trim();
      const email = (ask?.recipient_email || input.email || '').trim() || null;
      const phone = ask ? null : (input.phone || '').trim() || null;
      if (!name) return json({ error: 'Please add your name.' }, 400);
      if (!email && !phone) return json({ error: 'Add a phone number or an email so they can reply.' }, 400);
      if (await overVisitorLimit(client, req, pro.id)) return json({ code: 'slow_down', error: 'Please try again in a little while.' }, 429);
      const { data: result, error } = await client.rpc('capture_lead', {
        p_owner_id: pro.id, p_name: name, p_email: email, p_phone: phone,
        p_source: 'card_form', p_activity_type: 'form_submitted', p_activity_title: 'Private message from your review page',
        p_activity_description: `Private message from your review page (not posted anywhere):\n${input.message}`, p_meta_json: { review_page: true }, p_handle: pro.handle,
      });
      if (error || !(result as any)?.lead_id) {
        console.error('review-booster message failed', error?.message);
        return json({ error: "We couldn't send that. Please try again." }, 400);
      }
      await recordReminderConsent(client, pro.id, (result as any).lead_id, input.remindMe, 'review_page');
      return json({ ok: true });
    }

    if (body?.action === 'consent') {
      // The customer ticked the reminders box on the review page they reached from their own email link.
      const p = Consent.safeParse(body);
      if (!p.success) return json({ ok: false }, 400);
      const pro = await loadPro(client, p.data.handle);
      if (!pro || pro.is_demo) return json({ ok: false });
      const ask = await askFor(client, pro, p.data.token);
      if (!ask?.lead_id) return json({ ok: false });
      await recordReminderConsent(client, pro.id, ask.lead_id, true, 'review_page');
      return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('review-booster failed', err instanceof Error ? err.message : err);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
