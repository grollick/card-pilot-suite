import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createECDH, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { isActiveAdmin } from '../adminAccess.ts';
import { safeLink } from './rules.ts';
export const db = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
export const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
export { corsHeaders, isActiveAdmin };
export const sha = (x: string) => createHash('sha256').update(x).digest('hex');
// A generated secret is the seed. Derive the P-256 pair only in server memory, never write or log it.
export function vapidPair() {
  const seed = Deno.env.get('VAPID_PRIVATE_KEY'); if (!seed) throw new Error('Notification keys not configured');
  const ecdh = createECDH('prime256v1'); ecdh.setPrivateKey(createHash('sha256').update('guzzl.pro/vapid/v1:').update(seed).digest());
  return { publicKey: ecdh.getPublicKey().toString('base64url'), privateKey: ecdh.getPrivateKey().toString('base64url') };
}
export function receiptToken(id: string) { return createHmac('sha256', Deno.env.get('VAPID_PRIVATE_KEY')!).update('receipt:' + id).digest('base64url'); }
export function validReceipt(id: string, token: string) { try { const a = new TextEncoder().encode(receiptToken(id)), b = new TextEncoder().encode(token); return a.length === b.length && timingSafeEqual(a, b); } catch { return false; } }
export async function activeUser(req: Request, client: any) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await client.auth.getUser(token); if (error || !data?.user) return null;
  const { data: p } = await client.from('profiles').select('is_suspended').eq('id', data.user.id).maybeSingle();
  return p && !p.is_suspended ? data.user : null;
}
export async function createRequestProof(client: any, kind: 'lead' | 'booking', id: string) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const requestId = kind === 'lead' ? crypto.randomUUID() : id;
  const { error } = await client.from('push_request_tokens').insert({ request_kind: kind, request_id: requestId, lead_id: kind === 'lead' ? id : null, token_hash: sha(token) });
  if (error) return null;
  return { kind, id: requestId, token };
}
export async function requestProof(client: any, proof: { kind: string; id: string; token: string }) {
  if (proof.kind === 'estimate_request') {
    const { data } = await client.from('estimate_requests').select('id').eq('id', proof.id).eq('tracking_token', proof.token).maybeSingle(); return !!data;
  }
  const { data } = await client.from('push_request_tokens').select('id').eq('request_kind', proof.kind).eq('request_id', proof.id).eq('token_hash', sha(proof.token)).gt('expires_at', new Date().toISOString()).maybeSingle(); return !!data;
}
export async function recordBell(client: any, userId: string, title: string, body: string, link: string, sourceKey?: string) {
  const { error } = await client.from('business_notifications').upsert({ user_id: userId, type: 'news', title, body, urgency: 'low', link: safeLink(link) || '/app', source_key: sourceKey || null }, {onConflict:'source_key',ignoreDuplicates:true});
  if (error) throw new Error('Could not save the alert');
}
