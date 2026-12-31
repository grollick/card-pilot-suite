# supabase/functions
- A picture fetched from another website goes through `fetchPublicImage` in `_shared/safeUrl.ts` (https, DNS-checked on every redirect hop, size, time and picture-type limits), and AI functions take only an uploaded or app-stored image (`isOwnImageUrl`), so the server never fetches an address the caller chose unchecked.
