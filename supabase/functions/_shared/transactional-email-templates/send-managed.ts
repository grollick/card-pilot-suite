import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { sendTemplateEmail } from './send-email.ts'
import { BUSINESS_CONTACT_EMAIL, customerReplyTo } from '../contact.ts'
import { proLogoOnPlate } from '../brandLogoServer.ts'

/**
 * Emails guzzl.pro itself writes (account, plan and activity notices). Replies go to the
 * business mailbox, except pro notices about one customer, which reply to that customer.
 * Emails a pro sends to their own customer are not listed and keep their own reply rules.
 */
export const SYSTEM_REPLY_TEMPLATES: ReadonlySet<string> = new Set([
  'welcome',
  'confirm-email',
  'platform-invite',
  'plan-activated',
  'plan-subscription-admin',
  'new-lead',
  'lead-reminder',
  'estimate-response',
  'invoice-payment-reported',
  'card-view-alert',
])

/** These notices go to the pro and concern one identifiable customer. */
export const CUSTOMER_REPLY_TEMPLATES: ReadonlySet<string> = new Set([
  'new-lead',
  'lead-reminder',
  'estimate-response',
])

export interface ManagedEmailOptions {
  customerEmail?: string | null
  /** Sent without the unsubscribe footer: the recipient needs it to finish something they started. */
  essential?: boolean
  /** Reply address for an email a pro sends to their own customer; system templates keep their own rule. */
  replyTo?: string | null
  /** Display name before the sending address, e.g. "Mike's Plumbing via guzzl.pro". */
  fromName?: string | null
  /** The pro this email is sent for: their brand logo (the copy that reads on white) goes at the top. Never for system notices. */
  proUserId?: string | null
  /** Saved with the audit row (who sent it and why), so per-account limits can be counted. */
  metadata?: Record<string, unknown>
}

export type ManagedEmailOutcome =
  | { status: 'sent' | 'suppressed' }
  | { status: 'failed'; error: unknown }

function messageFor(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 1000)
}

async function recordOutcome(
  client: SupabaseClient,
  row: {
    message_id: string
    template_name: string
    recipient_email: string
    status: 'sent' | 'suppressed' | 'failed'
    error_message?: string
    metadata?: Record<string, unknown>
  },
) {
  const { error } = await client.from('email_send_log').insert(row)
  if (error) {
    console.error('Failed to record email outcome', { code: error.code, message: error.message })
  }
}

/** Sends through the scaffolded helper and preserves the app's delivery audit rows. */
export async function sendManagedTemplateEmail(
  client: SupabaseClient,
  templateName: string,
  recipientEmail: string,
  idempotencyKey: string,
  templateData: Record<string, unknown>,
  options: ManagedEmailOptions = {},
): Promise<ManagedEmailOutcome> {
  const messageId = crypto.randomUUID()
  const meta = options.metadata ? { metadata: options.metadata } : {}
  try {
    // The logo is looked up here, from the pro's own record; a caller cannot supply an address.
    const { proLogoUrl: _ignored, proLogoPlate: _ignoredPlate, ...safeData } = templateData as Record<string, unknown> & { proLogoUrl?: unknown; proLogoPlate?: unknown }
    const proLogo = options.proUserId && !SYSTEM_REPLY_TEMPLATES.has(templateName)
      ? await proLogoOnPlate(client as never, options.proUserId, { raster: true })
      : null
    const result = await sendTemplateEmail(templateName, recipientEmail, {
      idempotencyKey,
      templateData: proLogo ? { ...safeData, proLogoUrl: proLogo.url, proLogoPlate: proLogo.plate } : safeData,
      ...(options.essential ? { essential: true } : {}),
      ...(options.fromName ? { fromName: options.fromName } : {}),
      replyTo: CUSTOMER_REPLY_TEMPLATES.has(templateName)
        ? customerReplyTo(options.customerEmail)
        : SYSTEM_REPLY_TEMPLATES.has(templateName) ? BUSINESS_CONTACT_EMAIL : (options.replyTo || undefined),
    })
    if (result.sent) {
      await recordOutcome(client, {
        message_id: messageId,
        template_name: templateName,
        recipient_email: recipientEmail,
        ...meta,
        status: 'sent',
      })
      return { status: 'sent' }
    }
    if (result.reason === 'recipient_suppressed') {
      await recordOutcome(client, {
        message_id: messageId,
        template_name: templateName,
        recipient_email: recipientEmail,
        ...meta,
        status: 'suppressed',
      })
      return { status: 'suppressed' }
    }
    const error = new Error('Email was scheduled instead of sent')
    await recordOutcome(client, {
      message_id: messageId,
      template_name: templateName,
      recipient_email: recipientEmail,
      ...meta,
      status: 'failed',
      error_message: error.message,
    })
    return { status: 'failed', error }
  } catch (error) {
    await recordOutcome(client, {
      message_id: messageId,
      template_name: templateName,
      recipient_email: recipientEmail,
      ...meta,
      status: 'failed',
      error_message: messageFor(error),
    })
    return { status: 'failed', error }
  }
}
