import { z } from 'npm:zod@3';
import { db, json, corsHeaders, activeUser, requestProof, vapidPair, validReceipt, recordBell } from '../_shared/push/server.ts';
import { safePushEndpoint } from '../_shared/push/rules.ts';
import { dispatch } from '../_shared/push/deliver.ts';
const Proof = z.object({ kind: z.enum(['lead','booking','estimate_request']), id: z.string().uuid(), token: z.string().min(16).max(160) });
const Subscription = z.object({ endpoint: z.string().min(20).max(2000).refine(safePushEndpoint), keys: z.object({ p256dh: z.string().regex(/^[\w-]{87}$/), auth: z.string().regex(/^[\w-]{22}$/) }) });
const Schema = z.discriminatedUnion('action', [
 z.object({ action: z.literal('config') }),
 z.object({ action: z.literal('subscribe'), subscription: Subscription, proof: Proof.optional(), news: z.boolean().default(false), label: z.string().trim().min(1).max(80).default('This device') }),
 z.object({ action: z.literal('remove'), endpoint: z.string().max(2000), proof: Proof.optional() }),
 z.object({ action: z.literal('test') }),
 z.object({ action: z.literal('receipt'), id: z.string().uuid(), token: z.string().min(20).max(100), event: z.enum(['delivered','clicked']) }),
]);
Deno.serve(async req => {
 if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
 if (req.method !== 'POST') return json({ error: 'Method not allowed' },405);
 try {
  const parsed = Schema.safeParse(await req.json()); if (!parsed.success) return json({ error: 'Please check your notification settings.' },400);
  const b = parsed.data, client = db();
  if (b.action === 'config') return json({ publicKey: vapidPair().publicKey });
  if (b.action === 'receipt') {
    if (!validReceipt(b.id,b.token)) return json({ error: 'Not allowed' },403);
    const col = b.event === 'delivered' ? 'delivered_at' : 'clicked_at';
    const { error } = await client.from('push_queue').update({ [col]: new Date().toISOString() }).eq('id',b.id).is(col,null);
    if (error) throw error; return json({ ok:true });
  }
  const user = await activeUser(req,client);
  if (b.action === 'subscribe' || b.action === 'remove') {
    if (b.proof) { if (!await requestProof(client,b.proof)) return json({ error:'This request link has expired.' },403); }
    else if (!user) return json({ error:'Please sign in again.' },401);
    if (b.action === 'remove') {
      let q = client.from('push_subscriptions').delete().eq('endpoint',b.endpoint);
      q = b.proof ? q.eq('request_kind',b.proof.kind).eq('request_id',b.proof.id) : q.eq('user_id',user!.id);
      const { error } = await q; if (error) throw error; return json({ ok:true });
    }
    // Upsert on the server: an endpoint belongs to exactly one signed-in account, or a request.
    // Signing in as another pro moves this device; it must never keep the old pro's notifications.
    if (!b.proof) await client.from('push_subscriptions').delete().eq('endpoint',b.subscription.endpoint).not('user_id','is',null);
    const row = { endpoint:b.subscription.endpoint, ...b.subscription.keys, user_id:b.proof ? null:user!.id, request_kind:b.proof?.kind || null, request_id:b.proof?.id || null, news:b.proof ? b.news:false, device_label:b.label };
    let find = client.from('push_subscriptions').select('id').eq('endpoint',row.endpoint);
    find = b.proof ? find.eq('request_id',b.proof.id) : find.eq('user_id',user!.id);
    const { data: existing } = await find.maybeSingle();
    const { error } = existing ? await client.from('push_subscriptions').update(row).eq('id',existing.id) : await client.from('push_subscriptions').insert(row);
    if (error) throw error; return json({ ok:true });
  }
  if (!user) return json({ error:'Please sign in again.' },401);
  const { count, error } = await client.from('push_subscriptions').select('id',{count:'exact',head:true}).eq('user_id',user.id);
  if (error) throw error;
  if (!count) return json({ error:'Turn notifications on for a device first.' },400);
  await recordBell(client,user.id,'Test notification','Your notifications are on.','/app/settings');
  const { error: qerr } = await client.from('push_queue').insert({ user_id:user.id, category:'test',title:'Test notification',body:'Your notifications are on.',link:'/app/settings', tag:'test' });
  if (qerr) throw qerr;
  await dispatch(client); return json({ ok:true });
 } catch (e) { return json({ error:e instanceof SyntaxError ? 'Invalid request' : 'Could not save your notification choice. Please try again.' },e instanceof SyntaxError ? 400:500); }
});
