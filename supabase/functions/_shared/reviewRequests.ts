import { createHmac, timingSafeEqual } from 'node:crypto'
import { sendManagedTemplateEmail } from './transactional-email-templates/send-managed.ts'
import { BUSINESS_CONTACT_EMAIL, customerReplyTo } from './contact.ts'
import { effectiveTier } from './aiAccess.ts'
import { KEY_FOR_TIER, tierAtLeast } from './planTiers.ts'
import {
  REVIEW_LIMITS, REVIEW_MIN_TIER, REVIEW_TRIGGER, REVIEW_ASK_GAP_DAYS,
  fillReviewMessage, firstNameOf, reviewAskDecision, reviewReminderDue, reviewSettingsOf,
} from './reviewBooster.ts'

/**
 * Sends the review requests the database queued when a booking or job was marked completed
 * (queue_review_request), and the one reminder. Runs from the existing hourly check (push-admin
 * tick -> review-booster "process"), so it adds no scheduled job of its own. Every rule is checked here again when the message is due:
 * the plan, the on/off switch, the 90-day gap, unsubscribes, demo and suspended accounts.
 * Nothing here reads how the job went: every customer gets the same ask.
 */

const SITE = 'https://guzzl.pro'
const key = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

/** The link token for one ask: the ask's id and a signature only this server can make. */
export function reviewToken(askId: string): string {
  return `${askId}.${createHmac('sha256', key()).update('review-ask:' + askId).digest('base64url').slice(0, 32)}`
}
/** The ask a link token names, or null when the token was not made here. */
export function askIdFromToken(token: unknown): string | null {
  if (typeof token !== 'string' || token.length > 120) return null
  const [id] = token.split('.')
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '')) return null
  const a = new TextEncoder().encode(reviewToken(id)), b = new TextEncoder().encode(token)
  return a.length === b.length && timingSafeEqual(a, b) ? id : null
}

/** An address at example.com (or under it), which no real person can own. */
export const isMadeUpAddress = (email: string) => /@(?:[a-z0-9-]+\.)*example\.com$/i.test(email.trim())

export const isPaidForReviews = async (userId: string) => tierAtLeast(KEY_FOR_TIER[await effectiveTier(userId)], REVIEW_MIN_TIER)

type Ask = {
  id: string; user_id: string; lead_id: string | null; recipient_name: string | null; recipient_email: string | null
  status: string; sent_at: string | null; reminder_at: string | null; reminder_sent_at: string | null
  opened_at: string | null; review_clicks: unknown; booking_id: string | null; job_id: string | null
}
const ASK_COLUMNS = 'id,user_id,lead_id,recipient_name,recipient_email,status,sent_at,reminder_at,reminder_sent_at,opened_at,review_clicks,booking_id,job_id'

async function proFor(client: any, userId: string) {
  const { data } = await client.from('profiles')
    .select('id,name,company,email,phone,handle,is_demo,is_suspended,email_confirmed_at,review_settings').eq('id', userId).maybeSingle()
  return data as null | {
    id: string; name: string | null; company: string | null; email: string | null; phone: string | null; handle: string | null
    is_demo: boolean | null; is_suspended: boolean | null; email_confirmed_at: string | null; review_settings: unknown
  }
}

/** Everything the decision needs, read fresh from the database. */
async function decide(client: any, ask: Ask, pro: NonNullable<Awaited<ReturnType<typeof proFor>>>, now: number, ignoreGap: boolean) {
  const email = (ask.recipient_email || '').trim().toLowerCase()
  const settings = reviewSettingsOf(pro.review_settings)
  const since = new Date(now - REVIEW_ASK_GAP_DAYS * 86_400_000).toISOString()
  const [{ data: earlier }, { data: legacy }, { data: blocked }, { data: demoRecipient }, paid] = await Promise.all([
    client.from('scheduled_followups').select('sent_at').eq('user_id', ask.user_id).eq('trigger_type', REVIEW_TRIGGER)
      .eq('status', 'sent').eq('recipient_email', email).neq('id', ask.id).gte('sent_at', since).order('sent_at', { ascending: false }).limit(1),
    // Requests sent before the booster existed count too.
    client.from('email_send_log').select('created_at').eq('template_name', 'review-request').eq('status', 'sent')
      .eq('recipient_email', email).eq('metadata->>user_id', ask.user_id).is('metadata->>followup_id', null).gte('created_at', since).order('created_at', { ascending: false }).limit(1),
    client.from('suppressed_emails').select('id').eq('email', email).limit(1),
    client.from('profiles').select('id').eq('email', email).eq('is_demo', true).limit(1),
    isPaidForReviews(ask.user_id),
  ])
  const last = [earlier?.[0]?.sent_at, legacy?.[0]?.created_at].filter(Boolean).sort().pop() as string | undefined
  return {
    settings,
    decision: reviewAskDecision({
      paid, enabled: settings.enabled, email,
      proIsDemo: !!pro.is_demo, proCanEmail: !pro.is_suspended && !!pro.email_confirmed_at,
      recipientIsDemo: !!demoRecipient?.length, suppressed: !!blocked?.length,
      lastAskedAt: ignoreGap ? null : last ?? null, now,
    }),
  }
}

async function deliver(client: any, ask: Ask, pro: NonNullable<Awaited<ReturnType<typeof proFor>>>, message: string, reminder: boolean) {
  const business = (pro.company || pro.name || '').trim()
  const contact = [pro.phone, pro.email].map((v) => (v || '').trim()).filter(Boolean).join(', ')
  const to = (ask.recipient_email || '').trim().toLowerCase()
  const data = {
    customerName: firstNameOf(ask.recipient_name) || undefined,
    providerName: business || undefined,
    message: fillReviewMessage(message, { firstName: ask.recipient_name, business }),
    reviewUrl: `${SITE}/review/${encodeURIComponent(pro.handle || '')}?t=${reviewToken(ask.id)}`,
    contactLine: contact || undefined,
    reminder,
  }
  // example.com is reserved for made-up addresses and can never be a real inbox: those asks are
  // written to the log as a preview instead of being handed to the mail service.
  if (isMadeUpAddress(to)) {
    console.log('review ask preview (not delivered)', JSON.stringify({ id: ask.id, reminder, business, message: data.message, contact: data.contactLine, link: data.reviewUrl }))
    return { status: 'sent' as const }
  }
  return await sendManagedTemplateEmail(
    client, 'review-request', to,
    `${reminder ? 'review-reminder' : 'review-ask'}-${ask.id}`,
    data,
    {
      fromName: business ? `${business.slice(0, 40)} via guzzl.pro` : undefined,
      replyTo: pro.email ? customerReplyTo(pro.email) : BUSINESS_CONTACT_EMAIL,
      proUserId: ask.user_id,
      metadata: { user_id: ask.user_id, followup_id: ask.id, email_type: reminder ? 'review_reminder' : 'review_request', ...(ask.booking_id ? { booking_id: ask.booking_id } : {}) },
    },
  )
}

export async function processReviewAsks(client: any, now = Date.now()): Promise<{ sent: number; skipped: number; failed: number; reminded: number }> {
  const out = { sent: 0, skipped: 0, failed: 0, reminded: 0 }
  const nowIso = new Date(now).toISOString()
  const finish = (id: string, status: 'skipped' | 'failed') =>
    client.from('scheduled_followups').update(status === 'skipped' ? { status, sent_at: nowIso } : { status }).eq('id', id)

  const { data: due } = await client.from('scheduled_followups').select(ASK_COLUMNS)
    .eq('trigger_type', REVIEW_TRIGGER).eq('status', 'pending').lte('send_at', nowIso).order('send_at').limit(50)
  for (const ask of (due ?? []) as Ask[]) {
    try {
      const pro = await proFor(client, ask.user_id)
      if (!pro || !pro.handle) { await finish(ask.id, 'skipped'); out.skipped++; continue }
      const { settings, decision } = await decide(client, ask, pro, now, false)
      if (!decision.send) {
        console.log('review ask skipped', { id: ask.id, reason: decision.reason })
        await finish(ask.id, 'skipped'); out.skipped++; continue
      }
      // An account sends at most this many an hour; the rest wait for the next check.
      const { count } = await client.from('scheduled_followups').select('id', { count: 'exact', head: true })
        .eq('user_id', ask.user_id).eq('trigger_type', REVIEW_TRIGGER).eq('status', 'sent').gte('sent_at', new Date(now - 3_600_000).toISOString())
      if ((count ?? 0) >= REVIEW_LIMITS.perAccountPerHour) continue
      const outcome = await deliver(client, ask, pro, settings.message, false)
      if (outcome.status === 'suppressed') { await finish(ask.id, 'skipped'); out.skipped++; continue }
      if (outcome.status === 'failed') {
        console.error('review ask not sent', ask.id, outcome.error instanceof Error ? outcome.error.message : outcome.error)
        await finish(ask.id, 'failed'); out.failed++; continue
      }
      await client.from('scheduled_followups').update({
        status: 'sent', sent_at: nowIso,
        reminder_at: settings.reminderDays > 0 ? new Date(now + settings.reminderDays * 86_400_000).toISOString() : null,
      }).eq('id', ask.id)
      if (ask.lead_id) {
        await client.from('contact_activities').insert({
          user_id: ask.user_id, lead_id: ask.lead_id, activity_type: 'email', title: 'Review request sent',
          description: 'Sent automatically after the job was marked completed.',
        })
      }
      out.sent++
    } catch (err) {
      console.error('review ask failed', ask.id, err instanceof Error ? err.message : err)
      await finish(ask.id, 'failed'); out.failed++
    }
  }

  const { data: waiting } = await client.from('scheduled_followups').select(ASK_COLUMNS)
    .eq('trigger_type', REVIEW_TRIGGER).eq('status', 'sent').is('reminder_sent_at', null).lte('reminder_at', nowIso).order('reminder_at').limit(50)
  for (const ask of (waiting ?? []) as Ask[]) {
    try {
      // Claimed first, so a reminder can never go twice.
      const { data: claimed } = await client.from('scheduled_followups').update({ reminder_sent_at: nowIso })
        .eq('id', ask.id).is('reminder_sent_at', null).select('id')
      if (!claimed?.length) continue
      const pro = await proFor(client, ask.user_id)
      if (!pro || !pro.handle) continue
      const email = (ask.recipient_email || '').trim().toLowerCase()
      const { count: reviewed } = await client.from('reviews').select('id', { count: 'exact', head: true })
        .eq('user_id', ask.user_id).eq('reviewer_email', email).gte('created_at', ask.sent_at || nowIso)
      if (!reviewReminderDue(ask, (reviewed ?? 0) > 0, now)) continue
      const { settings, decision } = await decide(client, ask, pro, now, true)
      if (!decision.send || settings.reminderDays === 0) continue
      const outcome = await deliver(client, ask, pro, settings.message, true)
      if (outcome.status === 'sent') out.reminded++
    } catch (err) {
      console.error('review reminder failed', ask.id, err instanceof Error ? err.message : err)
    }
  }
  return out
}
