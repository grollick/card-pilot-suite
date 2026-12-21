import { createEmailWebhookHandler, type EmailWebhookEvent } from 'npm:@lovable.dev/email-js@0.17.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

type DeliveryReaction = {
  reason: 'bounce' | 'complaint' | 'unsubscribe'
  status: 'bounced' | 'complained' | 'suppressed'
  message: string
}

async function recordReaction(event: EmailWebhookEvent, reaction: DeliveryReaction) {
  const client = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
  const recipient = event.data.recipient.toLowerCase()

  // Delivery retries carry the same event id. The audit row is our idempotency record;
  // it is a convenience copy only and never decides whether future email may send.
  const { data: existing, error: lookupError } = await client.from('email_send_log')
    .select('id').filter('metadata->>event_id', 'eq', event.event_id).limit(1)
  if (lookupError) {
    console.error('Failed to check email event', {
      event_id: event.event_id,
      code: lookupError.code,
      message: lookupError.message,
    })
    throw lookupError
  }
  if (existing?.length) return

  const { error: suppressError } = await client.from('suppressed_emails').upsert(
    { email: recipient, reason: reaction.reason, metadata: null },
    { onConflict: 'email' },
  )
  if (suppressError) {
    console.error('Failed to record email suppression', {
      event_id: event.event_id,
      code: suppressError.code,
      message: suppressError.message,
    })
    throw suppressError
  }

  const { error: insertError } = await client.from('email_send_log').insert({
    message_id: event.data.message_id || null,
    template_name: 'system',
    recipient_email: recipient,
    status: reaction.status,
    error_message: reaction.message,
    metadata: { event_id: event.event_id },
  })
  if (insertError) {
    console.error('Failed to record email event', {
      event_id: event.event_id,
      code: insertError.code,
      message: insertError.message,
    })
    throw insertError
  }
}

const handler = createEmailWebhookHandler({
  apiKey: Deno.env.get('LOVABLE_API_KEY')!,
  on: {
    'email.bounced': async (event) => {
      await recordReaction(event, {
        reason: 'bounce',
        status: 'bounced',
        message: 'Permanent bounce — email address is invalid or rejected',
      })
    },
    'email.complaint': async (event) => {
      await recordReaction(event, {
        reason: 'complaint',
        status: 'complained',
        message: 'Spam complaint — recipient marked email as spam',
      })
    },
    'email.unsubscribed': async (event) => {
      await recordReaction(event, {
        reason: 'unsubscribe',
        status: 'suppressed',
        message: 'Recipient unsubscribed',
      })
    },
  },
})

Deno.serve((req) => handler(req))
