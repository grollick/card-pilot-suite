import { createHmac, timingSafeEqual } from 'node:crypto'
import { effectiveTier } from './aiAccess.ts'
import { KEY_FOR_TIER, tierAtLeast } from './planTiers.ts'
import {
  REPEAT_MIN_TIER, consentGiven, consentSourceOf, customerReferralSettingsOf, normalizeRefCode, refCodeFrom,
  referralActive, referralDecision, referrerFirstName, sameContact, type ConsentSource,
} from './repeatBusiness.ts'

/**
 * What the server does after a customer gets in touch through a card form, on top of saving the
 * contact: records their yes to reminders (only when they ticked the box) and notes the friend
 * who sent them (only through a real share code of this pro). Nothing here may stop the contact
 * itself from being saved, so every step swallows its own errors.
 */

const key = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isPaidForRepeat = async (userId: string) => tierAtLeast(KEY_FOR_TIER[await effectiveTier(userId)], REPEAT_MIN_TIER)

/** The link token for one reminder: its id and a signature only this server can make. */
export function reminderToken(id: string): string {
  return `${id}.${createHmac('sha256', key()).update('service-reminder:' + id).digest('base64url').slice(0, 32)}`
}
export function reminderIdFromToken(token: unknown): string | null {
  if (typeof token !== 'string' || token.length > 120) return null
  const [id] = token.split('.')
  if (!UUID.test(id || '')) return null
  const a = new TextEncoder().encode(reminderToken(id)), b = new TextEncoder().encode(token)
  return a.length === b.length && timingSafeEqual(a, b) ? id : null
}

/** Saves the customer's yes, with the date and the form it came from. Never overwrites an earlier yes. */
export async function recordReminderConsent(client: any, ownerId: string, leadId: string | null | undefined, ticked: unknown, source: ConsentSource): Promise<boolean> {
  try {
    if (!consentGiven(ticked) || !leadId || !consentSourceOf(source)) return false
    const { data, error } = await client.from('leads')
      .update({ reminder_consent_at: new Date().toISOString(), reminder_consent_source: source })
      .eq('id', leadId).eq('user_id', ownerId).is('reminder_consent_at', null).select('id')
    if (error) { console.error('reminder consent not saved', error.message); return false }
    return !!data?.length
  } catch (err) {
    console.error('reminder consent not saved', err instanceof Error ? err.message : err)
    return false
  }
}

/** True when the pro has no contact with this email or phone yet. Asked before the contact is saved. */
export async function isNewCustomer(client: any, ownerId: string, email: string | null | undefined, phone: string | null | undefined): Promise<boolean> {
  const e = (email || '').trim().toLowerCase(), p = (phone || '').trim()
  if (!e && !p) return false
  const [byEmail, byPhone] = await Promise.all([
    e ? client.from('leads').select('id').eq('user_id', ownerId).ilike('email', e.replace(/[%_\\]/g, '\\$&')).limit(1) : Promise.resolve({ data: [] }),
    p ? client.from('leads').select('id').eq('user_id', ownerId).eq('phone', p).limit(1) : Promise.resolve({ data: [] }),
  ])
  return !(byEmail.data ?? []).length && !(byPhone.data ?? []).length
}

/** The pro's referral offer, or null when it is off, expired or not on their plan. */
export async function activeReferralOffer(client: any, ownerId: string, now = Date.now()): Promise<{ reward: string } | null> {
  const { data: pro } = await client.from('profiles').select('customer_referral_settings,is_demo,is_suspended').eq('id', ownerId).maybeSingle()
  if (!pro || pro.is_demo || pro.is_suspended) return null
  const settings = customerReferralSettingsOf(pro.customer_referral_settings)
  if (!settings.enabled) return null
  return referralActive(settings, await isPaidForRepeat(ownerId), now) ? { reward: settings.reward } : null
}

/** The share code row for this pro, with the customer who owns it. */
export async function referralCode(client: any, ownerId: string, raw: unknown) {
  const code = normalizeRefCode(raw)
  if (!code) return null
  const { data } = await client.from('customer_referral_codes').select('id,user_id,lead_id,code,leads(name,email,phone)').eq('code', code).eq('user_id', ownerId).maybeSingle()
  return data as null | { id: string; user_id: string; lead_id: string; code: string; leads: { name: string | null; email: string | null; phone: string | null } | null }
}

/** The customer's own share code, made the first time it is asked for. */
export async function ensureReferralCode(client: any, ownerId: string, leadId: string): Promise<string | null> {
  const { data: have } = await client.from('customer_referral_codes').select('code').eq('user_id', ownerId).eq('lead_id', leadId).maybeSingle()
  if (have?.code) return have.code
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = refCodeFrom(crypto.getRandomValues(new Uint8Array(8)))
    const { error } = await client.from('customer_referral_codes').insert({ user_id: ownerId, lead_id: leadId, code })
    if (!error) return code
    const { data: again } = await client.from('customer_referral_codes').select('code').eq('user_id', ownerId).eq('lead_id', leadId).maybeSingle()
    if (again?.code) return again.code
  }
  return null
}

/**
 * Notes that a new customer was sent by an existing one. One reward per new customer, never for
 * yourself (same email or phone), and only through a code that belongs to this pro.
 */
export async function tagReferral(client: any, input: {
  ownerId: string; code: unknown; friendLeadId: string | null | undefined; friendIsNew: boolean
  friendName?: string | null; email?: string | null; phone?: string | null
}): Promise<'recorded' | 'skipped'> {
  try {
    if (!input.code || !input.friendLeadId) return 'skipped'
    const [offer, row] = await Promise.all([activeReferralOffer(client, input.ownerId), referralCode(client, input.ownerId, input.code)])
    const { data: earlier } = row
      ? await client.from('customer_referrals').select('id').eq('user_id', input.ownerId).eq('referred_lead_id', input.friendLeadId).limit(1)
      : { data: [] }
    const decision = referralDecision({
      active: !!offer, codeFound: !!row,
      self: !!row && (row.lead_id === input.friendLeadId || sameContact(row.leads ?? {}, { email: input.email, phone: input.phone })),
      friendIsNew: input.friendIsNew, alreadyReferred: !!earlier?.length,
    })
    if (!decision.ok || !row || !offer) {
      if (row) console.log('customer referral not recorded', { reason: decision.ok ? 'off' : decision.reason })
      return 'skipped'
    }
    const { error } = await client.from('customer_referrals').insert({
      user_id: input.ownerId, code_id: row.id, referrer_lead_id: row.lead_id, referred_lead_id: input.friendLeadId, reward_text: offer.reward,
    })
    if (error) { if (error.code !== '23505') console.error('customer referral not saved', error.message); return 'skipped' }
    const referrer = (row.leads?.name || '').trim() || 'a customer'
    const friend = (input.friendName || '').trim() || 'a new customer'
    await client.from('contact_activities').insert([
      { user_id: input.ownerId, lead_id: input.friendLeadId, activity_type: 'note', title: `Referred by ${referrer}`, description: `Came through ${referrerFirstName(referrer) || 'their'}'s share link. Reward you offered: ${offer.reward}. You give the reward; guzzl.pro does not pay it.` },
      { user_id: input.ownerId, lead_id: row.lead_id, activity_type: 'note', title: `Referred ${friend}`, description: `${friend} got in touch through their share link. Reward you offered: ${offer.reward}. You give the reward; guzzl.pro does not pay it.` },
    ])
    return 'recorded'
  } catch (err) {
    console.error('customer referral failed', err instanceof Error ? err.message : err)
    return 'skipped'
  }
}

/** A scrambled copy of the visitor's network address, counted per hour. The address itself is never stored. */
export async function overVisitorLimit(client: any, req: Request, ownerId: string, scope: string, max: number): Promise<boolean> {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'unknown'
  const hash = createHmac('sha256', key()).update(`${scope}:${ip}`).digest('hex')
  const since = new Date(Date.now() - 3_600_000).toISOString()
  const { count } = await client.from('receptionist_hits').select('id', { count: 'exact', head: true }).eq('visitor_hash', hash).gte('created_at', since)
  if ((count ?? 0) >= max) return true
  const { data: card } = await client.from('cards').select('id').eq('user_id', ownerId).eq('is_primary', true).maybeSingle()
  if (card) await client.from('receptionist_hits').insert({ visitor_hash: hash, card_id: card.id })
  return false
}
