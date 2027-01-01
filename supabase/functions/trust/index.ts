import { z } from 'npm:zod@3';
import { db, json, corsHeaders, activeUser, isActiveAdmin } from '../_shared/push/server.ts';
import { effectiveTier } from '../_shared/aiAccess.ts';
import { TRUST_BUCKET, TRUST_PLAN_CODE, TRUST_PLAN_MESSAGE, approvedDocumentPathOk, cleanRegistryUrl, cleanTrustFields, documentPathOk, trustPlanAllowed } from './rules.ts';
import { stampDocument } from './stamp.ts';
import { publicDocument } from './publicDocument.ts';

/**
 * Trust panel. A pro on a paid plan saves a licence or insurance record with its private document;
 * an admin or the founder reviews it. Nothing here trusts the browser: the plan, the owner of a
 * document and the admin role are all checked on the server, and records can only be written here.
 */
const Kind = z.enum(['licence', 'insurance']);
const Schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save'), kind: Kind, fields: z.record(z.unknown()), documentPath: z.string().max(200).optional() }),
  z.object({ action: z.literal('display'), showLast3: z.boolean() }),
  z.object({ action: z.literal('share_document'), kind: Kind, share: z.boolean() }),
  z.object({ action: z.literal('public_document'), cardId: z.string().uuid(), kind: Kind }),
  z.object({ action: z.literal('remove'), kind: Kind }),
  z.object({ action: z.literal('admin_queue') }),
  z.object({ action: z.literal('admin_history') }),
  z.object({ action: z.literal('admin_document'), itemId: z.string().uuid() }),
  z.object({ action: z.literal('admin_decide'), itemId: z.string().uuid(), approve: z.boolean(), reason: z.string().trim().max(300).optional(), registryUrl: z.string().trim().max(2000).optional() }),
]);
const ADMIN_ROLES = ['admin', 'founder'];
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date());

async function names(client: any, ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map<string, any>();
  const { data, error } = await client.from('profiles').select('id,name,company,handle,city').in('id', unique);
  if (error) throw error;
  return new Map((data || []).map((p: any) => [p.id, p]));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Please check the details and try again.' }, 400);
    const b = parsed.data, client = db();
    // Anonymous visitors get only a copy the document owner explicitly shared. The database
    // checks the exact card, account, consent, approval and expiry before returning any path.
    if (b.action === 'public_document') {
      const copy = await publicDocument(client, b.cardId, b.kind);
      return copy ? json(copy) : json({ error: 'This document is not available to visitors.' }, 404);
    }
    const user = await activeUser(req, client);
    if (!user) return json({ error: 'Please sign in again.' }, 401);

    if (b.action.startsWith('admin_')) {
      if (!await isActiveAdmin(client, user.id, ADMIN_ROLES)) return json({ error: 'Only an admin can review trust documents.' }, 403);
      if (b.action === 'admin_queue') {
        const { data, error } = await client.from('trust_items').select('id,user_id,kind,reference_number,issuer,region,policy_type,expires_on,submitted_at')
          .eq('status', 'waiting').order('submitted_at').order('id').limit(200);
        if (error) throw error;
        const who = await names(client, (data || []).map((r: any) => r.user_id));
        return json({ rows: (data || []).map((r: any) => ({ ...r, pro: who.get(r.user_id) || null })) });
      }
      if (b.action === 'admin_history') {
        const { data, error } = await client.from('trust_review_log').select('*').order('created_at', { ascending: false }).order('id').limit(100);
        if (error) throw error;
        const who = await names(client, (data || []).flatMap((r: any) => [r.user_id, r.actor_id]));
        return json({ rows: (data || []).map((r: any) => ({ ...r, pro: who.get(r.user_id) || null, actor: who.get(r.actor_id)?.name || null })) });
      }
      if (b.action === 'admin_document') {
        const { data: item } = await client.from('trust_items').select('document_path,approved_document_path,status').eq('id', b.itemId).maybeSingle();
        if (!item) return json({ error: 'That item is no longer there.' }, 404);
        const path = item.status === 'checked' && item.approved_document_path ? item.approved_document_path : item.document_path;
        const { data, error } = await client.storage.from(TRUST_BUCKET).createSignedUrl(path, 300);
        if (error || !data?.signedUrl) return json({ error: 'The document could not be opened.' }, 404);
        return json({ url: data.signedUrl, pdf: path.endsWith('.pdf') });
      }
      if (b.action === 'admin_decide') {
        if (!b.approve && !b.reason) return json({ error: 'Say what needs to change.' }, 400);
        const registryUrl = b.approve ? cleanRegistryUrl(b.registryUrl) : null;
        if (b.approve && !registryUrl) return json({ error: 'Paste a full registry lookup URL before approving.' }, 400);
        const { data: item, error: itemError } = await client.from('trust_items').select('id,user_id,kind,document_path,status').eq('id', b.itemId).maybeSingle();
        if (itemError) throw itemError;
        if (!item) return json({ error: 'That item is no longer there.' }, 404);
        if (item.status !== 'waiting') return json({ error: 'That item has already been reviewed or changed.' }, 409);

        let approvedPath: string | null = null;
        const discardStamp = async () => {
          if (approvedPath) {
            await client.storage.from(TRUST_BUCKET).remove([approvedPath]);
            approvedPath = null;
          }
        };
        if (b.approve) {
          const { data: original, error: downloadError } = await client.storage.from(TRUST_BUCKET).download(item.document_path);
          if (downloadError || !original) return json({ error: 'The original document could not be opened. Ask the pro to upload it again.' }, 400);
          const extension = item.document_path.split('.').pop()?.toLowerCase() || '';
          let stamped;
          try {
            stamped = await stampDocument(new Uint8Array(await original.arrayBuffer()), extension, today());
          } catch {
            return json({ error: 'The document could not be stamped. Ask the pro to upload a clear JPG, PNG, WebP or PDF.' }, 400);
          }
          approvedPath = `${item.user_id}/${item.kind}-approved-${crypto.randomUUID()}.${stamped.extension}`;
          if (!approvedDocumentPathOk(item.user_id, item.kind, approvedPath)) return json({ error: 'The stamped copy could not be used. Please try again.' }, 400);
          const { error: uploadError } = await client.storage.from(TRUST_BUCKET).upload(approvedPath, stamped.bytes, { contentType: stamped.contentType, upsert: false });
          if (uploadError) {
            await discardStamp();
            return json({ error: 'The stamped copy could not be stored. Please try again.' }, 400);
          }
        }

        try {
          const { data, error } = await client.rpc('trust_decide', {
            p_item: b.itemId, p_admin: user.id, p_approve: b.approve, p_reason: b.reason || null,
            p_registry_url: registryUrl, p_approved_document_path: approvedPath,
          });
          if (error) {
            await discardStamp();
            if (/registry_required/.test(error.message)) return json({ error: 'Paste a full registry lookup URL before approving.' }, 400);
            if (/stamp_required/.test(error.message)) return json({ error: 'The stamped copy could not be used. Please try again.' }, 400);
            if (/not_waiting|not_found/.test(error.message)) return json({ error: 'That item has already been reviewed or changed.' }, 409);
            if (error.code === '42501') return json({ error: 'Only an admin can review trust documents.' }, 403);
            throw error;
          }
          return json({ ok: true, ...data });
        } catch (e) {
          await discardStamp();
          throw e;
        }
      }
    }

    if (b.action === 'display') {
      const { error } = await client.from('trust_items').update({ show_last3: b.showLast3, updated_at: new Date().toISOString() }).eq('user_id', user.id).eq('kind', 'licence');
      if (error) throw error;
      return json({ ok: true });
    }

    if (b.action === 'share_document') {
      if (b.share && !trustPlanAllowed(await effectiveTier(user.id))) return json({ error: TRUST_PLAN_MESSAGE, code: TRUST_PLAN_CODE }, 403);
      const { data: item, error: itemError } = await client.from('trust_items').select('id,status,expires_on,document_path,approved_document_path,reviewed_at')
        .eq('user_id', user.id).eq('kind', b.kind).maybeSingle();
      if (itemError) throw itemError;
      if (!item) return json({ error: 'Add a document first.' }, 404);
      if (b.share && (item.status !== 'checked' || (item.expires_on && item.expires_on <= today())))
        return json({ error: 'Only a checked, current document can be shared.' }, 400);

      // Approvals from before stamped copies were introduced still have a real admin decision.
      // Make that missing copy when the owner opts in; never expose the original instead.
      let approvedPath = item.approved_document_path as string | null;
      let newStamp = false;
      if (b.share && !approvedPath) {
        if (!item.reviewed_at) return json({ error: 'This document needs a fresh review before it can be shared.' }, 400);
        const { data: original, error: downloadError } = await client.storage.from(TRUST_BUCKET).download(item.document_path);
        if (downloadError || !original) return json({ error: 'The original document could not be opened. Please upload it again.' }, 400);
        const extension = item.document_path.split('.').pop()?.toLowerCase() || '';
        const stampDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date(item.reviewed_at));
        let stamped;
        try {
          stamped = await stampDocument(new Uint8Array(await original.arrayBuffer()), extension, stampDate);
        } catch {
          return json({ error: 'The document could not be stamped. Please upload a clear JPG, PNG, WebP or PDF.' }, 400);
        }
        approvedPath = `${user.id}/${b.kind}-approved-${crypto.randomUUID()}.${stamped.extension}`;
        if (!approvedDocumentPathOk(user.id, b.kind, approvedPath)) return json({ error: 'The stamped copy could not be used. Please try again.' }, 400);
        const { error: uploadError } = await client.storage.from(TRUST_BUCKET).upload(approvedPath, stamped.bytes, { contentType: stamped.contentType, upsert: false });
        if (uploadError) {
          await client.storage.from(TRUST_BUCKET).remove([approvedPath]);
          return json({ error: 'The stamped copy could not be stored. Please try again.' }, 400);
        }
        newStamp = true;
      }

      const changes: Record<string, unknown> = { share_document: b.share, updated_at: new Date().toISOString() };
      if (newStamp) changes.approved_document_path = approvedPath;
      let update = client.from('trust_items').update(changes).eq('id', item.id).eq('user_id', user.id);
      if (b.share) {
        update = update.eq('status', 'checked');
        update = item.approved_document_path
          ? update.eq('approved_document_path', item.approved_document_path)
          : update.is('approved_document_path', null);
      }
      const { data: saved, error } = await update.select('id').maybeSingle();
      if (error) {
        if (newStamp) await client.storage.from(TRUST_BUCKET).remove([approvedPath!]);
        throw error;
      }
      if (!saved) {
        if (newStamp) await client.storage.from(TRUST_BUCKET).remove([approvedPath!]);
        return json({ error: 'The document changed. Refresh and try again.' }, 409);
      }
      return json({ ok: true });
    }

    if (b.action === 'remove') {
      const { data: item } = await client.from('trust_items').select('id,document_path,approved_document_path').eq('user_id', user.id).eq('kind', b.kind).maybeSingle();
      if (!item) return json({ ok: true });
      const { error } = await client.from('trust_items').delete().eq('id', item.id);
      if (error) throw error;
      const paths = [item.document_path, item.approved_document_path].filter((path: string | null | undefined): path is string => !!path);
      if (paths.length) await client.storage.from(TRUST_BUCKET).remove(paths);
      await client.from('trust_review_log').insert({ item_id: item.id, user_id: user.id, kind: b.kind, action: 'removed', actor_id: user.id });
      return json({ ok: true });
    }

    if (b.action === 'save') {
      // The plan comes from the server's own record, never from the request.
      if (!trustPlanAllowed(await effectiveTier(user.id))) return json({ error: TRUST_PLAN_MESSAGE, code: TRUST_PLAN_CODE }, 403);
      const clean = cleanTrustFields(b.kind, b.fields, today());
      if (!clean.ok) return json({ error: clean.error }, 400);
      const { data: existing } = await client.from('trust_items').select('id,document_path,approved_document_path').eq('user_id', user.id).eq('kind', b.kind).maybeSingle();
      let path = existing?.document_path as string | undefined;
      if (b.documentPath && b.documentPath !== path) {
        if (!documentPathOk(user.id, b.kind, b.documentPath)) return json({ error: 'That document could not be used. Upload it again.' }, 400);
        const file = b.documentPath.slice(user.id.length + 1);
        const { data: found } = await client.storage.from(TRUST_BUCKET).list(user.id, { search: file, limit: 5 });
        if (!found?.some((f: any) => f.name === file)) return json({ error: 'That document could not be found. Upload it again.' }, 400);
        path = b.documentPath;
      }
      if (!path) return json({ error: b.kind === 'licence' ? 'Add a photo or PDF of your licence.' : 'Add a photo or PDF of your certificate.' }, 400);
      const now = new Date().toISOString();
      const { data: saved, error } = await client.from('trust_items').upsert({
        user_id: user.id, kind: b.kind, ...clean.fields, document_path: path, approved_document_path: null, share_document: false, status: 'waiting', review_reason: null,
        reviewed_by: null, reviewed_at: null, submitted_at: now, updated_at: now,
        reminded_30_on: null, reminded_7_on: null, expired_notified_on: null,
      }, { onConflict: 'user_id,kind' }).select('id').single();
      if (error) throw error;
      const oldPaths = [
        existing?.document_path && existing.document_path !== path ? existing.document_path : null,
        existing?.approved_document_path || null,
      ].filter((path: string | null | undefined): path is string => !!path);
      if (oldPaths.length) await client.storage.from(TRUST_BUCKET).remove(oldPaths);
      await client.from('trust_review_log').insert({ item_id: saved.id, user_id: user.id, kind: b.kind, action: 'submitted', actor_id: user.id,
        details: { issuer: clean.fields.issuer, region: clean.fields.region, policy_type: clean.fields.policy_type, expires_on: clean.fields.expires_on } });
      return json({ ok: true, id: saved.id, status: 'waiting' });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: e instanceof SyntaxError ? 'Invalid request' : 'Something went wrong. Please try again.' }, e instanceof SyntaxError ? 400 : 500);
  }
});
