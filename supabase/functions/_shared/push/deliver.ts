import webpush from 'npm:web-push@3.6.7';
import { BUSINESS_CONTACT_MAILTO } from '../contact.ts';
import { DEFAULT_PREFERENCES, eventAllowed, quietNow, nextQuietEnd, deadSubscription, safeLink, safePushEndpoint } from './rules.ts';
import { receiptToken, vapidPair, isActiveAdmin } from './server.ts';
import { allRows } from './audience.ts';

export async function dispatch(client: any) {
  const pair = vapidPair(); webpush.setVapidDetails(BUSINESS_CONTACT_MAILTO, pair.publicKey, pair.privateKey);
  const { data: rows, error } = await client.rpc('claim_push_queue', { p_limit: 50 }); if (error) throw error;
  for (const q of rows || []) {
    const save = async (v: any) => { const { error } = await client.from('push_queue').update(v).eq('id', q.id); if (error) throw error; };
    try {
      if (q.broadcast_id) {
        const {data: b} = await client.from('push_broadcasts').select('created_by').eq('id',q.broadcast_id).maybeSingle();
        if (!b || !await isActiveAdmin(client,b.created_by,['admin','founder'])) {await save({status:'skipped',skip_reason:'sender_unavailable',processed_at:new Date().toISOString()});continue;}
      }
      let prefs = { ...DEFAULT_PREFERENCES };
      if (q.user_id) {
        const [{ data: profile }, { data: p }] = await Promise.all([
          client.from('profiles').select('is_suspended,is_demo').eq('id', q.user_id).maybeSingle(),
          client.from('push_preferences').select('*').eq('user_id', q.user_id).maybeSingle()]);
        if (!profile || profile.is_suspended || profile.is_demo) { await save({ status: 'skipped', skip_reason: 'account_unavailable', processed_at: new Date().toISOString() }); continue; }
        prefs = { ...prefs, ...p };
      }
      if (!eventAllowed(q.category, prefs)) { await save({ status: 'skipped', skip_reason: 'preference_off', processed_at: new Date().toISOString() }); continue; }
      if (q.category !== 'test' && quietNow(prefs)) { await save({ status: 'pending', not_before: nextQuietEnd(prefs).toISOString(), attempts: 0 }); continue; }
      const subs = await allRows(() => {
        let query = client.from('push_subscriptions').select('*').order('id');
        if (q.user_id) query = query.eq('user_id', q.user_id);
        else if (q.subscription_id) query = query.eq('id', q.subscription_id).eq('news', true);
        else query = query.eq('request_kind', q.request_kind).eq('request_id', q.request_id);
        return query;
      });
      if (!subs.length) { await save({ status: 'no_device', processed_at: new Date().toISOString() }); continue; }
      let sent = 0, failed = 0, temporary = false;
      const seen = new Set<string>();
      for (const s of subs) {
        if (seen.has(s.endpoint)) continue; seen.add(s.endpoint);
        if (!safePushEndpoint(s.endpoint)) { failed++; await client.from('push_subscriptions').delete().eq('id', s.id); continue; }
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({
            title: q.title, body: q.body, link: safeLink(q.link) || '/', image: q.image_url || undefined,
            tag: q.tag || q.id, id: q.id, receipt: receiptToken(q.id),
          }), { TTL: 60 * 60 * 24, urgency: q.category === 'news' ? 'low' : 'normal', timeout: 10000 });
          sent++; await client.from('push_subscriptions').update({ last_sent_at: new Date().toISOString() }).eq('id', s.id);
        } catch (e) {
          const status = (e as any)?.statusCode;
          failed++;
          if (deadSubscription(status)) await client.from('push_subscriptions').delete().eq('id', s.id);
          else if (status === 429 || status >= 500 || !status) temporary = true;
          // Never log the exception: web-push errors carry endpoints, keys and payloads.
        }
      }
      if (!sent && temporary && q.attempts < 3) await save({ status: 'pending', not_before: new Date(Date.now() + 5 * 60000).toISOString(), devices_failed: failed });
      else await save({ status: sent ? 'sent' : 'failed', devices_sent: sent, devices_failed: failed, processed_at: new Date().toISOString() });
    } catch { await save({ status: q.attempts < 3 ? 'pending' : 'failed', not_before: new Date(Date.now() + 5 * 60000).toISOString(), skip_reason: 'send_error' }); }
  }
  return (rows || []).length;
}
