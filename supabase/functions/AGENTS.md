# supabase/functions
- A picture fetched from another website goes through `fetchPublicImage` in `_shared/safeUrl.ts` (https, DNS-checked on every redirect hop, size, time and picture-type limits), and AI functions take only an uploaded or app-stored image (`isOwnImageUrl`), so the server never fetches an address the caller chose unchecked.
- Edge functions and database triggers are the only writers of `autopilot_log`, `daily_metrics`, `automation_runs`, new `scheduled_followups` and recurring-plan visit counters (browsers have read access only), so shown totals cannot be faked.
