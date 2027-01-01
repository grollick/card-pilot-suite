import { db, json, corsHeaders } from '../_shared/push/server.ts';
import { dispatch } from '../_shared/push/deliver.ts';
// Only the database can wake the sender. Each queued notification carries a private one-time ticket
// that never leaves the server; the database's wake-up call sends one and it is used up here.
// The wake-up still carries no event, recipient or payload. All work is read from the server-only queue.
const TICKET = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TICKET_MINUTES = 15;
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const ticket = req.headers.get('x-dispatch-ticket') || '';
  if (!TICKET.test(ticket)) return json({ error: 'Unauthorized' }, 401);
  const client = db();
  const { data: used, error } = await client.from('push_queue').update({ dispatch_ticket: null })
    .eq('dispatch_ticket', ticket)
    .gte('created_at', new Date(Date.now() - TICKET_MINUTES * 60000).toISOString())
    .select('id');
  if (error || !used?.length) return json({ error: 'Unauthorized' }, 401);
  try { const body = await req.json(); if (!body || Object.keys(body).length) return json({ error: 'No input accepted' }, 400); }
  catch { return json({ error: 'Invalid request' }, 400); }
  const work = dispatch(client).catch(() => { console.error('Notification dispatch failed'); });
  const runtime = (globalThis as any).EdgeRuntime;
  if (runtime?.waitUntil) runtime.waitUntil(work); else await work;
  return json({ accepted: true }, 202);
});
