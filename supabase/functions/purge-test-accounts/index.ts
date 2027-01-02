import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { mayPurge } from './rule.ts';

/**
 * Deletes the empty sign-in records that testing leaves behind (agent-test+...@example.com with
 * no profile). Run by the scheduler only, on demand: it has no schedule of its own.
 * Body: { "dryRun": true } lists how many would go without deleting anything.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const failure = authenticateCronRequest(req);
  if (failure) return new Response(JSON.stringify({ error: 'Not allowed' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  try {
    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dryRun === true;
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    // The candidates come from a server-only database lookup (made-up test addresses with no profile);
    // each one is checked again here before the sign-in record is deleted through the admin API.
    const { data: rows, error: listErr } = await client.rpc('leftover_test_sign_ins');
    if (listErr) throw listErr;
    const found = (rows ?? []) as { id: string; email: string }[];
    let removed = 0, kept = 0, failed = 0;
    for (const user of found) {
      const { data: profile } = await client.from('profiles').select('id').eq('id', user.id).maybeSingle();
      if (!mayPurge({ email: user.email, hasProfile: !!profile })) { kept++; continue; }
      if (dryRun) { removed++; continue; }
      const { error } = await client.auth.admin.deleteUser(user.id);
      if (error) { failed++; console.error('test sign-in not removed', error.message); } else removed++;
    }
    console.log('purge-test-accounts', JSON.stringify({ dryRun, checked: found.length, removed, kept, failed }));
    return new Response(JSON.stringify({ ok: true, dryRun, checked: found.length, removed, kept, failed }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    console.error('purge-test-accounts failed', err instanceof Error ? err.message : err);
    return new Response(JSON.stringify({ error: 'Something went wrong' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
