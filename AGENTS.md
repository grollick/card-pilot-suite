# Project architecture
- Public plan cards and comparison rows derive from `planDisplay.ts`, with capacity and branding values read from `planLimits.ts`, so marketing and enforcement do not drift.
- Alternate landing URLs redirect to the homepage while preserving search and hash values, so existing referral links retain their context.
- Resolve stored plan keys through the app and edge `planTiers.ts` helpers; keep both helpers equivalent with parity tests, so aliases never change entitlements or displayed identity.
- Adapt historical business-subscription identities at the read boundary without changing stored keys or entitlements, because that catalog predates the account-plan mapping and reverses its paid keys.
- Reset card-editor drafts and cancel queued saves when the selected card changes, so missing theme fields cannot inherit another card's branding.
- Explicit setup reruns use the rerun query flag rather than clearing onboarding completion, so leaving the wizard never blocks access to the account.- PayPal subscription products live in `src/lib/paypalPlans.ts`, mirrored byte-for-byte in `supabase/functions/_shared/paypalPlans.ts` (parity test), so browser and server never disagree on plan id, price or plan key.
- Only the `plan-subscribe` edge function writes `plan_subscriptions` and switches `profiles.plan` from a subscription, and only after PayPal API verification or admin confirmation, because the browser's word is never trusted for money.
- Receipts store user-folder object paths and resolve legacy URLs into signed links at display time, so private storage can be enabled after publishing without rewriting expense rows.
- Normalize admin plan counts and confirmed-subscription totals in the shared stats read boundary, so admin screens agree without changing the published statistics function or saved plans.
- Blog and sitemap combine live HeyCatch articles with owner-approved editorial posts in `_shared/editorialArticles.ts`; never copy HeyCatch content into storage, so its key stays server-side and upstream articles remain current.
- HeyCatch browser analytics initializes once in `src/main.tsx`; keep pageviews and clicks on autocapture, and send explicit events only for confirmed business outcomes so visits are not duplicated or lost.
- AI and scraping edge functions call `_shared/aiAccess.ts` for the plan and monthly allowance, and `_shared/safeUrl.ts` before fetching any caller-supplied address, so paid services are never reachable on the browser's word alone.
- Free-plan caps live in `src/lib/freeLimits.ts`, mirrored byte-for-byte in `supabase/functions/_shared/freeLimits.ts` (parity test) and matched by the database limit triggers; only the signed-in owner's own direct adds are checked, so customer-originated leads and bookings can never be refused.
- Estimates and invoices share `src/components/SendToCustomerDialog.tsx`; each document's share function resolves the recipient from its own contact server-side, so the browser never supplies an email address.
- Account and formerly queued app emails use the managed auth handler, `_shared/transactional-email-templates/send-managed.ts` and the managed events receiver; separate Resend features stay outside that path because they never used the legacy queue.

