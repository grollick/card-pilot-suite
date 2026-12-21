import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { sendTemplateEmail } from './send-email.ts'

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
): Promise<ManagedEmailOutcome> {
  const messageId = crypto.randomUUID()
  try {
    const result = await sendTemplateEmail(templateName, recipientEmail, {
      idempotencyKey,
      templateData,
    })
    if (result.sent) {
      await recordOutcome(client, {
        message_id: messageId,
        template_name: templateName,
        recipient_email: recipientEmail,
        status: 'sent',
      })
      return { status: 'sent' }
    }
    if (result.reason === 'recipient_suppressed') {
      await recordOutcome(client, {
        message_id: messageId,
        template_name: templateName,
        recipient_email: recipientEmail,
        status: 'suppressed',
      })
      return { status: 'suppressed' }
    }
    const error = new Error('Email was scheduled instead of sent')
    await recordOutcome(client, {
      message_id: messageId,
      template_name: templateName,
      recipient_email: recipientEmail,
      status: 'failed',
      error_message: error.message,
    })
    return { status: 'failed', error }
  } catch (error) {
    await recordOutcome(client, {
      message_id: messageId,
      template_name: templateName,
      recipient_email: recipientEmail,
      status: 'failed',
      error_message: messageFor(error),
    })
    return { status: 'failed', error }
  }
}
