import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import { sendManagedTemplateEmail } from '../_shared/transactional-email-templates/send-managed.ts'
import { isActiveAdmin } from '../_shared/adminAccess.ts'

const Body = z.object({
  recipientEmail: z.string().trim().email().max(255),
  recipientName: z.string().trim().max(200).optional(),
  senderName: z.string().trim().max(200).optional(),
  personalMessage: z.string().trim().max(2000).optional(),
  referralCode: z.string().trim().max(100).optional(),
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' })

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !serviceKey) return json(500, { error: 'Server configuration error' })
    const client = createClient(url, serviceKey)

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    const { data: authData } = token ? await client.auth.getUser(token) : { data: { user: null } }
    if (!authData.user) return json(401, { error: 'Please sign in again.' })

    // A suspended admin keeps their sign-in until it runs out, so the role alone is never enough.
    if (!(await isActiveAdmin(client, authData.user.id, ['admin', 'founder']))) {
      return json(403, { error: 'Only admins can do that.' })
    }

    const parsed = Body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json(400, { error: 'Please check the invite details.', fields: parsed.error.flatten().fieldErrors })
    const input = parsed.data
    const outcome = await sendManagedTemplateEmail(
      client,
      'platform-invite',
      input.recipientEmail,
      `invite-${input.recipientEmail.toLowerCase()}-${Date.now()}`,
      {
        recipientName: input.recipientName || undefined,
        senderName: input.senderName || undefined,
        personalMessage: input.personalMessage || undefined,
        referralCode: input.referralCode || undefined,
      },
    )
    if (outcome.status === 'failed') {
      console.error('Platform invite email failed', outcome.error)
      return json(500, { error: 'Failed to send invite' })
    }
    return json(200, { success: true, suppressed: outcome.status === 'suppressed' })
  } catch (error) {
    console.error('platform-invite error', error)
    return json(500, { error: 'Failed to send invite' })
  }
})
