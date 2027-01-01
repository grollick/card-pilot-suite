import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { GatewayError, editImage } from 'npm:@lovable.dev/ai-gateway@0.4.1';
import type {} from '../_shared/ai-gateway/models.d.ts';
import { getUserId, unauthorized } from '../_shared/auth.ts';
import { checkAiAccess } from '../_shared/aiAccess.ts';
import { isAccountSuspended, ACCOUNT_SUSPENDED_MESSAGE } from '../_shared/accountStatus.ts';
import { LOGO_CLEANUP_PROMPT, MAX_LOGO_BYTES, decodeLogoImage } from './rules.ts';

/**
 * Automatic logo clean-up, the part the browser cannot do: a logo on a photo or other busy background
 * is redrawn on nothing. Signed-in pros on a paid plan only, one picture per call (sent inline, never
 * fetched from an address), counted against the monthly AI allowance. The browser keeps the original
 * and shows the result beside it, so a bad redraw is never used without the pro choosing it.
 * Any failure answers 200 with ok:false so the upload carries on with the logo as it was.
 */
const Body = z.object({ image: z.string().min(40).max(Math.ceil(MAX_LOGO_BYTES * 1.4) + 64) });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const KEPT = 'We kept your logo as you uploaded it.';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const userId = await getUserId(req);
    if (!userId) return unauthorized(corsHeaders);
    let raw: unknown;
    try { raw = await req.json(); } catch { return json({ error: 'Send the logo picture.' }, 400); }
    const parsed = Body.safeParse(raw);
    if (!parsed.success) return json({ error: 'Send the logo picture.', fields: parsed.error.flatten().fieldErrors }, 400);
    const picture = decodeLogoImage(parsed.data.image);
    if (!picture) return json({ error: 'That picture could not be read. Send a PNG, JPG or WebP up to 4 MB.' }, 400);

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    if (await isAccountSuspended(db, userId)) return json({ error: ACCOUNT_SUSPENDED_MESSAGE }, 403);
    const access = await checkAiAccess(userId, { minTier: 'pro' });
    if (access.denied) return json({ ok: false, code: access.denied.code, message: `${access.denied.error} ${KEPT}` });

    try {
      const result = await editImage({
        model: 'openai/gpt-image-2.5-sunburst',
        image: new Blob([picture.bytes], { type: picture.type }),
        prompt: LOGO_CLEANUP_PROMPT,
        background: 'transparent',
        output_format: 'png',
        quality: 'medium',
        size: 'auto',
        n: 1,
      });
      const b64 = result.data?.[0]?.b64_json;
      if (!b64) return json({ ok: false, message: `The clean-up came back empty. ${KEPT}` });
      return json({ ok: true, image: `data:image/png;base64,${b64}` });
    } catch (err) {
      if (err instanceof GatewayError) {
        console.error('logo-cleanup gateway error', err.code, err.httpStatus, JSON.stringify(err.ids ?? {}));
        return json({ ok: false, message: `The automatic clean-up isn't available right now. ${KEPT}` });
      }
      throw err;
    }
  } catch (err) {
    console.error('logo-cleanup failed', err instanceof Error ? err.message : err);
    return json({ ok: false, message: `The automatic clean-up didn't work this time. ${KEPT}` });
  }
});
