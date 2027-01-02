import { z } from 'npm:zod@3';
import { timingSafeEqual } from 'node:crypto';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { activeUser, db, json, corsHeaders } from '../_shared/push/server.ts';
import { REVIEW_TRIGGER } from '../_shared/reviewBooster.ts';
import { askIdFromToken } from '../_shared/reviewRequests.ts';
import {
  activeReferralOffer, ensureReferralCode, isPaidForRepeat, overVisitorLimit, referralCode,
} from '../_shared/customerExtras.ts';
import { REFERRAL_LIMITS, REMINDER_TRIGGER, referralBanner, referralShareLink, referrerFirstName } from '../_shared/repeatBusiness.ts';
import { TAP_KINDS, cardResults, monthStart, teaserOf, type Pair, type ResultsRows, type TapKind } from './results.ts';
import { processServiceReminders } from './reminders.ts';

/**
 * Repeat business and results for a pro's card:
 * - process_reminders: the hourly check sends the service reminders that came due (server only).
 * - ref_info / share_link / reward: customer referrals. The pro gives the reward; guzzl.pro never pays it.
 * - results: "Your card's results". The Free plan gets the top two numbers only; the rest never leaves the server.
 */

const handle = z.string().trim().min(1).max(100);
const RefInfo = z.object({ action: z.literal('ref_info'), handle, code: z.string().max(40) });
const ShareLink = z.object({ action: z.literal('share_link'), leadId: z.string().uuid().nullish(), handle: handle.nullish(), token: z.string().max(120).nullish() });
const Reward = z.object({ action: z.literal('reward'), id: z.string().uuid(), who: z.enum(['referrer', 'friend']), given: z.boolean() });
const Results = z.object({ action: z.literal('results'), offsetMin: z.number().int().min(-840).max(840).default(0) });

/** The pro behind a handle, only when their card is one the public can see. */
async function publicPro(client: any, rawHandle: string) {
  const { data: pro } = await client.from('profiles').select('id,handle,is_demo,is_suspended').eq('handle', rawHandle.toLowerCase()).maybeSingle();
  if (!pro || pro.is_suspended || pro.is_demo) return null;
  const { data: live } = await client.rpc('account_has_public_card', { p_user_id: pro.id });
  return live === true ? (pro as { id: string; handle: string }) : null;
}

/** Every matching row, a thousand at a time. */
async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await query(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return rows;
}

async function resultsRows(client: any, userId: string, now: number, offsetMin: number): Promise<ResultsRows> {
  const since = new Date(monthStart(now, offsetMin)).toISOString();
  const count = async (build: (q: any) => any): Promise<Pair> => {
    const base = () => build(client.from('analytics_events').select('id', { count: 'exact', head: true }).eq('user_id', userId));
    const [m, a] = await Promise.all([base().gte('created_at', since), base()]);
    return { month: m.count ?? 0, all: a.count ?? 0 };
  };
  const reminders = async (): Promise<Pair> => {
    const base = () => client.from('scheduled_followups').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('trigger_type', REMINDER_TRIGGER).eq('status', 'sent');
    const [m, a] = await Promise.all([base().gte('sent_at', since), base()]);
    return { month: m.count ?? 0, all: a.count ?? 0 };
  };
  const [leads, referrals, bookings, estimates, jobs, invoices, payments, views, remindersSent, ...tapCounts] = await Promise.all([
    all<any>((f, t) => client.from('leads').select('id,source,created_at,from_customer').eq('user_id', userId).order('id').range(f, t)),
    all<any>((f, t) => client.from('customer_referrals').select('referred_lead_id').eq('user_id', userId).order('id').range(f, t)),
    all<any>((f, t) => client.from('bookings').select('id,lead_id,created_at,from_customer,reminder_followup_id,deposit_invoice_id').eq('user_id', userId).order('id').range(f, t)),
    all<any>((f, t) => client.from('estimates').select('id,lead_id,booking_id,sent_at,approved_at').eq('user_id', userId).order('id').range(f, t)),
    all<any>((f, t) => client.from('jobs').select('id,lead_id').eq('user_id', userId).order('id').range(f, t)),
    all<any>((f, t) => client.from('invoices').select('id,lead_id,estimate_id,job_id,amount_paid,paid_at,updated_at').eq('user_id', userId).order('id').range(f, t)),
    all<any>((f, t) => client.from('invoice_payments').select('invoice_id,amount,paid_at').eq('user_id', userId).order('id').range(f, t)),
    count((q) => q.eq('event_type', 'card_view')),
    reminders(),
    ...TAP_KINDS.map((k) => count((q) => (k === 'save' ? q.eq('event_type', 'contact_saved') : q.eq('event_type', 'button_click').eq('meta_json->>cta', k)))),
  ]);
  const taps = Object.fromEntries(TAP_KINDS.map((k, i) => [k, tapCounts[i] as Pair])) as Record<TapKind, Pair>;
  return { leads, referredLeadIds: referrals.map((r) => r.referred_lead_id), bookings, estimates, jobs, invoices, payments, views: views as Pair, taps, remindersSent: remindersSent as Pair };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  try {
    const client = db();

    if (body?.action === 'process_reminders') {
      // The hourly check (called by the server only).
      const bearer = new TextEncoder().encode((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
      const expected = new TextEncoder().encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const fromServer = bearer.length === expected.length && timingSafeEqual(bearer, expected);
      if (!fromServer && authenticateCronRequest(req)) return json({ error: 'Not allowed' }, 401);
      return json({ ok: true, ...(await processServiceReminders(client)) });
    }

    if (body?.action === 'ref_info') {
      const p = RefInfo.safeParse(body);
      if (!p.success) return json({ found: false });
      const pro = await publicPro(client, p.data.handle);
      if (!pro) return json({ found: false });
      // Codes cannot be guessed at speed: each visitor gets a few lookups an hour.
      if (await overVisitorLimit(client, req, pro.id, 'refinfo', REFERRAL_LIMITS.lookupsPerHour)) return json({ found: false }, 429);
      const [offer, row] = await Promise.all([activeReferralOffer(client, pro.id), referralCode(client, pro.id, p.data.code)]);
      if (!offer || !row) return json({ found: false });
      // Only the first name, and only when the person who shared gave one.
      const firstName = referrerFirstName(row.leads?.name) || null;
      return json({ found: true, code: row.code, reward: offer.reward, banner: referralBanner({ firstName, reward: offer.reward }) });
    }

    if (body?.action === 'share_link') {
      const p = ShareLink.safeParse(body);
      if (!p.success) return json({ error: 'Invalid request' }, 400);
      let ownerId: string | null = null, leadId: string | null = null, proHandle: string | null = null;
      if (p.data.leadId) {
        // The pro asks for one of their own customers' links.
        const user = await activeUser(req, client);
        if (!user) return json({ error: 'Please sign in again.' }, 401);
        const { data: lead } = await client.from('leads').select('id').eq('id', p.data.leadId).eq('user_id', user.id).maybeSingle();
        if (!lead) return json({ error: 'Contact not found' }, 404);
        const { data: me } = await client.from('profiles').select('handle').eq('id', user.id).maybeSingle();
        ownerId = user.id; leadId = lead.id; proHandle = me?.handle ?? null;
      } else if (p.data.handle && p.data.token) {
        // The customer's own link, from the review page they reached through their email.
        const pro = await publicPro(client, p.data.handle);
        const askId = askIdFromToken(p.data.token);
        if (!pro || !askId) return json({ active: false });
        const { data: ask } = await client.from('scheduled_followups').select('lead_id').eq('id', askId).eq('user_id', pro.id).eq('trigger_type', REVIEW_TRIGGER).maybeSingle();
        if (!ask?.lead_id) return json({ active: false });
        ownerId = pro.id; leadId = ask.lead_id; proHandle = pro.handle;
      }
      if (!ownerId || !leadId || !proHandle) return json({ active: false });
      const offer = await activeReferralOffer(client, ownerId);
      if (!offer) return json({ active: false });
      const code = await ensureReferralCode(client, ownerId, leadId);
      if (!code) return json({ error: "We couldn't make the link. Please try again." }, 500);
      return json({ active: true, link: referralShareLink(proHandle, code), reward: offer.reward });
    }

    if (body?.action === 'reward') {
      const p = Reward.safeParse(body);
      if (!p.success) return json({ error: 'Invalid request' }, 400);
      const user = await activeUser(req, client);
      if (!user) return json({ error: 'Please sign in again.' }, 401);
      const column = p.data.who === 'referrer' ? 'referrer_rewarded_at' : 'friend_rewarded_at';
      const { data, error } = await client.from('customer_referrals').update({ [column]: p.data.given ? new Date().toISOString() : null })
        .eq('id', p.data.id).eq('user_id', user.id).select('id');
      if (error || !data?.length) return json({ error: 'Referral not found' }, 404);
      return json({ ok: true });
    }

    if (body?.action === 'results') {
      const p = Results.safeParse(body);
      if (!p.success) return json({ error: 'Invalid request' }, 400);
      const user = await activeUser(req, client);
      if (!user) return json({ error: 'Please sign in again.' }, 401);
      const now = Date.now();
      const results = cardResults(await resultsRows(client, user.id, now, p.data.offsetMin), now, p.data.offsetMin);
      // Free gets the top two numbers. The rest is left out here, on the server.
      return json((await isPaidForRepeat(user.id)) ? results : teaserOf(results));
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('card-growth failed', err instanceof Error ? err.message : err);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
