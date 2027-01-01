import { TRUST_BUCKET, approvedDocumentPathOk } from './rules.ts';

/** The database returns a path only for an explicitly shared, current approved copy on this card. */
export async function publicDocument(client: any, cardId: string, kind: string) {
  const { data: path, error: lookupError } = await client.rpc('get_public_trust_document', { p_card_id: cardId, p_kind: kind });
  if (lookupError) throw lookupError;
  // Defence in depth: even a stale or malformed database result cannot sign an original upload.
  const owner = typeof path === 'string' ? path.split('/')[0] : '';
  if (!approvedDocumentPathOk(owner, kind, path)) return null;
  const { data, error } = await client.storage.from(TRUST_BUCKET).createSignedUrl(path, 60);
  return error || !data?.signedUrl ? null : { url: data.signedUrl, pdf: path.endsWith('.pdf') };
}