import { db, json, corsHeaders } from '../_shared/push/server.ts';
import { dispatch } from '../_shared/push/deliver.ts';
// A public wake-up carries no event, recipient or payload. All work is read from the server-only queue.
// Callers cannot create or change a notification here, nor read results.
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try { const body = await req.json(); if (!body || Object.keys(body).length) return json({ error: 'No input accepted' }, 400); }
  catch { return json({ error: 'Invalid request' }, 400); }
  const work = dispatch(db()).catch(() => { console.error('Notification dispatch failed'); });
  const runtime = (globalThis as any).EdgeRuntime;
  if (runtime?.waitUntil) runtime.waitUntil(work); else await work;
  return json({ accepted: true }, 202);
});
