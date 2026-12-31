import type { Audience } from './rules.ts';
// Paging cannot assume that a short response is the final one (the Data API cap can change).
export async function allRows(query: () => any) {
  const result: any[] = []; for (let offset = 0;;) { const { data, error } = await query().range(offset, offset + 499); if (error) throw error; if (!data?.length) return result; result.push(...data); offset += data.length; }
}
export async function audienceTargets(client: any, a: Audience, callerId: string) {
  if (a.type === 'me') return [{ user_id: callerId, subscription_id: null }];
  const recipients: any[] = [];
  if (a.type !== 'seekers') {
    const data = await allRows(() => client.rpc('push_pro_audience', { p_plan: a.type === 'plan' ? a.plan : null, p_city: a.type === 'location' ? a.city || null : null, p_region: a.type === 'location' ? a.region || null : null, p_trade: a.type === 'trade' ? a.trade : null }));
    for (const r of data || []) recipients.push({ user_id: r.user_id, subscription_id: null });
  }
  if (a.type === 'seekers' || a.type === 'everyone') {
    const subs = await allRows(() => client.from('push_subscriptions').select('id,endpoint').is('user_id', null).eq('news', true).order('id'));
    const seen = new Set<string>();
    for (const s of subs) if (!seen.has(s.endpoint)) { seen.add(s.endpoint); recipients.push({ user_id: null, subscription_id: s.id }); }
  }
  return recipients;
}
