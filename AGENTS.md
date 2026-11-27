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
