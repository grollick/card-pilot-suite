import { sendManagedTemplateEmail } from '../_shared/transactional-email-templates/send-managed.ts'
import { BUSINESS_CONTACT_EMAIL, customerReplyTo } from '../_shared/contact.ts'
import { isMadeUpAddress } from '../_shared/reviewRequests.ts'
import { isPaidForRepeat, reminderToken } from '../_shared/customerExtras.ts'
import {
  REMINDER_LATE_HOURS, REMINDER_LIMITS, REMINDER_TRIGGER, addMonths, fillReminderMessage, reminderBookLink,
  reminderDecision, reminderDue, reminderRuleOf,
} from '../_shared/repeatBusiness.ts'

/**
 * Service reminders: "remind customers N months after {service}". Run from the existing hourly
 * check. Nothing is queued ahead of time: each hour it looks for finished bookings whose reminder
 * came due in the last 24 hours, so a reminder that was missed while the check was down is never
 * sent late, and a rule switched on today never mails years of old customers.
 *
 * A reminder goes only to a customer who ticked the reminders box themselves (leads.reminder_consent_at).
 * Every rule is checked here, when the email is due: plan, consent, unsubscribes, demo accounts.
 */

type Pro = { id: string; name: string | null; company: string | null; email: string | null; phone: string | null; handle: string | null; is_demo: boolean | null; is_suspended: boolean | null; email_confirmed_at: string | null }

export async function processServiceReminders(client: any, now = Date.now()): Promise<{ sent: number; skipped: number; failed: number }> {
  const out = { sent: 0, skipped: 0, failed: 0 }
  const nowIso = new Date(now).toISOString()
  const { data: services } = await client.from('booking_services')
    .select('id,user_id,name,active,reminder_months,reminder_message').not('reminder_months', 'is', null).eq('active', true).order('id').limit(1000)
  const pros = new Map<string, { pro: Pro | null; paid: boolean }>()
  const proFor = async (userId: string) => {
    if (!pros.has(userId)) {
      const { data } = await client.from('profiles').select('id,name,company,email,phone,handle,is_demo,is_suspended,email_confirmed_at').eq('id', userId).maybeSingle()
      pros.set(userId, { pro: data ?? null, paid: data ? await isPaidForRepeat(userId) : false })
    }
    return pros.get(userId)!
  }

  for (const service of services ?? []) {
    const rule = reminderRuleOf(service)
    if (!rule) continue
    // Only bookings that finished about N months ago can be due now; the exact check is reminderDue.
    const lo = new Date(addMonths(now - REMINDER_LATE_HOURS * 3_600_000, -rule.months).getTime() - 3 * 86_400_000).toISOString()
    const hi = new Date(addMonths(now, -rule.months).getTime() + 3 * 86_400_000).toISOString()
    const { data: bookings } = await client.from('bookings')
      .select('id,user_id,lead_id,customer_name,end_datetime,leads(name,email,reminder_consent_at)')
      .eq('user_id', service.user_id).eq('service_id', service.id).eq('status', 'completed')
      .gte('end_datetime', lo).lte('end_datetime', hi).not('lead_id', 'is', null).order('end_datetime').limit(200)
    for (const booking of bookings ?? []) {
      try {
        const due = reminderDue(booking.end_datetime, rule.months, now)
        if (due !== 'send') continue
        const { pro, paid } = await proFor(service.user_id)
        const lead = booking.leads as { name: string | null; email: string | null; reminder_consent_at: string | null } | null
        const email = (lead?.email || '').trim().toLowerCase()
        const [{ data: sentBefore }, { data: again }, { data: blocked }, { data: demoRecipient }] = await Promise.all([
          client.from('scheduled_followups').select('id').eq('trigger_type', REMINDER_TRIGGER).eq('booking_id', booking.id).limit(1),
          client.from('bookings').select('id').eq('user_id', service.user_id).eq('lead_id', booking.lead_id).neq('id', booking.id)
            .gt('start_datetime', booking.end_datetime).in('status', ['requested', 'pending', 'confirmed', 'completed']).limit(1),
          email ? client.from('suppressed_emails').select('id').eq('email', email).limit(1) : Promise.resolve({ data: [] }),
          email ? client.from('profiles').select('id').eq('email', email).eq('is_demo', true).limit(1) : Promise.resolve({ data: [] }),
        ])
        const decision = reminderDecision({
          paid, rule, consentAt: lead?.reminder_consent_at, email,
          proIsDemo: !!pro?.is_demo, proCanEmail: !!pro && !!pro.handle && !pro.is_suspended && !!pro.email_confirmed_at,
          recipientIsDemo: !!demoRecipient?.length, suppressed: !!blocked?.length,
          alreadySent: !!sentBefore?.length, bookedAgain: !!again?.length, due,
        })
        if (!decision.send || !pro) {
          if (!decision.send && decision.reason !== 'already_sent') console.log('service reminder skipped', { booking: booking.id, reason: decision.reason })
          out.skipped++; continue
        }
        // An account sends at most this many an hour; the rest wait for the next check, while still inside the 24 hours.
        const { count } = await client.from('scheduled_followups').select('id', { count: 'exact', head: true })
          .eq('user_id', service.user_id).eq('trigger_type', REMINDER_TRIGGER).eq('status', 'sent').gte('sent_at', new Date(now - 3_600_000).toISOString())
        if ((count ?? 0) >= REMINDER_LIMITS.perAccountPerHour) continue
        // Claimed first (one row per booking, ever), so a reminder can never go twice.
        const { data: claim, error: claimErr } = await client.from('scheduled_followups').insert({
          user_id: service.user_id, lead_id: booking.lead_id, trigger_type: REMINDER_TRIGGER, booking_id: booking.id,
          recipient_name: (lead?.name || booking.customer_name || '').slice(0, 200), recipient_email: email,
          send_at: addMonths(booking.end_datetime, rule.months).toISOString(), status: 'pending', step_number: 1,
        }).select('id').single()
        if (claimErr || !claim) { out.skipped++; continue }

        const business = (pro.company || pro.name || '').trim()
        const contact = [pro.phone, pro.email].map((v) => (v || '').trim()).filter(Boolean).join(', ')
        const data = {
          providerName: business || undefined,
          serviceName: service.name || undefined,
          message: fillReminderMessage(rule.message, { firstName: lead?.name || booking.customer_name, business, service: service.name, months: rule.months }),
          bookUrl: reminderBookLink(pro.handle!, service.id, reminderToken(claim.id)),
          contactLine: contact || undefined,
        }
        let outcome: { status: 'sent' | 'suppressed' } | { status: 'failed'; error: unknown }
        if (isMadeUpAddress(email)) {
          // example.com can never be a real inbox: written to the log as a preview, never handed to the mail service.
          console.log('service reminder preview (not delivered)', JSON.stringify({ id: claim.id, business, service: service.name, message: data.message, contact: data.contactLine, link: data.bookUrl }))
          outcome = { status: 'sent' }
        } else {
          outcome = await sendManagedTemplateEmail(client, 'service-reminder', email, `service-reminder-${claim.id}`, data, {
            fromName: business ? `${business.slice(0, 40)} via guzzl.pro` : undefined,
            replyTo: pro.email ? customerReplyTo(pro.email) : BUSINESS_CONTACT_EMAIL,
            proUserId: service.user_id,
            metadata: { user_id: service.user_id, followup_id: claim.id, email_type: 'service_reminder', booking_id: booking.id },
          })
        }
        if (outcome.status === 'sent') {
          await client.from('scheduled_followups').update({ status: 'sent', sent_at: nowIso }).eq('id', claim.id)
          await client.from('contact_activities').insert({
            user_id: service.user_id, lead_id: booking.lead_id, activity_type: 'email', title: 'Service reminder sent',
            description: `${service.name}: the reminder this customer asked for.`,
          })
          out.sent++
        } else if (outcome.status === 'suppressed') {
          await client.from('scheduled_followups').update({ status: 'skipped', sent_at: nowIso }).eq('id', claim.id); out.skipped++
        } else {
          console.error('service reminder not sent', claim.id, outcome.error instanceof Error ? outcome.error.message : outcome.error)
          await client.from('scheduled_followups').update({ status: 'failed' }).eq('id', claim.id); out.failed++
        }
      } catch (err) {
        console.error('service reminder failed', booking.id, err instanceof Error ? err.message : err)
        out.failed++
      }
    }
  }
  return out
}
