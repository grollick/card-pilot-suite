# Landing page and plan cleanup
- [x] Redirect alternate landing links to the homepage with query strings preserved; remove the alternate admin entry.
- [x] Fix the homepage headline and beta wording without changing colours.
- [x] Share one audited plan display between homepage pricing, pricing cards and comparison table.
- [x] Remove leftover upgrade claims and verify public pages, limits and beta plan availability.

# Batch P
- [x] Align tier helpers, limits, labels and four pricing cards without changing account values.
- [x] Audit server plan storage and enforcement; fix safe mismatches and report risks (legacy subscription quotas and database limit functions left unchanged).
- [x] Test aliases and verify pricing on phone, tablet and desktop; report changes.

# Batch Q
- [x] PayPal products config (app + server mirror), plan_subscriptions table, founders_spots_left, plan-subscribe function, emails.
- [x] PayPal button, Plans screen, admin Subscriptions, pricing/upgrade links opened.
- [x] Live signed-in Plans screen checked during Batch R, including phone bottom clearance.
- [ ] Real PayPal subscription check (needs the owner to test with a real account).
- [ ] Automatic PayPal verification needs PAYPAL_API_CLIENT_ID and PAYPAL_API_SECRET; until then admins confirm by hand.

# Monitoring fixes
- [x] Verify and fix card design and pending-save isolation when switching cards; two regression tests reproduce the old failure and pass after the fix.
- [x] Verify and fix explicit setup-wizard reruns for completed accounts; three regression tests and signed-in Settings → Continue → profession selection pass.
- [x] Check signed-in editor and full test suite; resolve confirmed findings. Live second-card switching is blocked by the existing cards_user_id_unique constraint; no schema change was made.
# Batch R step 1
- [x] Store receipt paths and use one-hour signed links, including old URL rows; receipts storage unchanged.
- [x] Restrict card-assets listing without breaking public image links; managed only the selected findings.
- [x] Correct confirmed-subscription admin totals and canonical plan breakdowns, Beta countdown and Plans bottom clearance.
- [x] All 240 tests pass; signed-in admin, Expenses and phone Plans checked; public image loads and anonymous listing returns empty.
- [x] Step 2 receipt access changes prepared for the report only; not applied. Existing-receipt UI opening could not be exercised because the bucket and expense list are empty; the owner's Agency access hides PayPal purchase buttons.

# Batch S
- [x] HeyCatch blog: `blog` and `sitemap` functions, /blog and /blog/{slug}, head tags, Blog links, tests.
- [x] Load a real article: verified “Field Service Engineer: Skills, Pay and How to Get Hired” on preview and guzzl.pro; list and full article load and the empty state is absent.
- [ ] Add more HeyCatch articles: waits on publishing Ready articles in HeyCatch or enabling its automatic publishing; the connected article key is read-only and no HeyCatch publishing connection is available here.
- [x] Add three owner-approved guzzl.pro posts alongside HeyCatch using the existing article layout; blog and sitemap deployed, all three checked in preview and live, phone layout checked, all 262 tests pass.

# Website audit (HeyCatch)
- [x] Quick wins: headline, beta wording, founders price on homepage, download objection, trade wording, missed-call card, price anchor, guarantee terms.
- [x] SEO: homepage title, one description per page, /sitemap.xml, llms.txt, Organization / Product / FAQ data.
- [ ] Founder block: name, company and owner-provided story shown; LinkedIn waits on the owner. Sector examples are separate from the founder identity.
- [ ] Real testimonials, usage count and review badges: wait on real customers.
- [ ] Comparison (/vs) pages: bigger bet, not started.

# Sector photos
- [x] Create six illustrative photos: plumbing, electrical, landscaping, barber, nail salon and instructor.
- [x] Add the same labelled gallery to the homepage and About page; all six images load at desktop and phone widths; 259 tests pass.

# Public social icons
- [x] Add and check Facebook and LinkedIn page-sharing icons on homepage and industry landing pages; desktop and phone checks pass, all 264 tests pass.
- [x] Add a separate Facebook profile icon using the owner-provided address; no unprovided profiles are shown.

# Batch U
- [x] Invoices: shared Send to customer dialog, invoice-sent email, server-chosen recipient, list row menu.
- [x] Signup buttons and /onboarding open the signup form on every screen size.
- [x] Free limits on the server: 20 contacts, 3 services, by-hand adds only; customer leads always saved.
- [x] Receipt date: no guessed or future dates; today in the user's time zone.
- [x] Onboarding wording and one welcome pop-up per visit.
- [ ] Monthly limits (bookings, invoices, estimates per month) left as they are; waits on the owner's decision.


# Customer page visual upgrades
- [x] Blue example hero and quick trade links.
- [x] Reuse homepage replay animations for customer steps, including reduced motion.
- [x] Check phone, tablet, desktop and tests.

# Full product showcase video
- [x] Confirm about two minutes, with male and female narrators taking turns.
- [x] Verify featured tools; payment links go to the pro's provider, social posting is manual, and customer email automation is not confirmed end to end.
- [x] Approve the accurate two-minute story, with alternating voices and unconfirmed email features omitted.
- [x] Create and verify the fresh two-minute upbeat music preview.
- [x] Get the owner's soundtrack choice before rendering; use the new upbeat electro-funk track.
- [x] Render and verify the two-minute captioned showcase with alternating Sulafat/Achird voices; format, full decode, example screens and caption layout checked. Listening and Facebook playback remain unchecked.

# Second snowplowing video (storm day)
- [x] Owner approves the 90-second storm-day story (flipped truck opening, on duty, repeat plans, team jobs, photos, invoice and expenses, review and social).
- [x] Owner approved the new driving rock track.
- [x] Render finished; 90-second portrait export, full decode and sampled screens checked. Captions and QR codes checked by the renderer. Shared the video; listening and Facebook playback remain unchecked. Nothing is posted.

# All-pros Facebook video (paid)
- [x] Owner chose two endings: one sending people to the website, one to the Facebook page.
- [x] Owner chose about 45 seconds.
- [x] Owner approved the story and the scroll-stopping opening frame (story review done: each job tool gets its own readable moment in the 45-second version).
- [x] Owner approved the dance-pop soundtrack for both endings.
- [x] Both 45-second endings and separate cover rendered; format, full decode and sampled visuals checked and shared. Listening and Facebook playback remain unchecked. Nothing posted or put into a paid campaign.

# Thunder Bay local-first video
- [x] Draft and independently review a punchy 45-second local-first story, with the free card as the call to action.
- [x] Owner approves storyboard and reuse of the all-pros soundtrack before rendering.
- [x] Captioned 45-second video and cover finished; format, full decode and sampled visuals checked and shared. Listening and Facebook playback remain unchecked. Nothing posted or put into a paid campaign.

# Thunder Bay Facebook pictures
- [x] Confirm Thunder Bay pros as the audience and Facebook posts / permitted groups as the placement.
- [x] Create and inspect three matching blue graphics with labelled example screens.
- [x] Write matching post copy and group the Files for sharing; copy membership returned pending, pictures ready. Nothing posted.
- [x] Create and inspect six additional matching pictures, write six captions and add them to the same collection; pictures ready, caption membership pending. Nothing posted.

# Card editor audit (2026-12-30)
- [x] Fix preset layout wipe; test all four presets, custom colours, Undo, reload and public Holo parity.
- [x] Fix New card dialog focus; creation remains blocked by the one-card database constraint (no migration authorised).
- [x] Fix theme-editor partial saves and false Undo history; browser-check Undo/Redo, unchanged Done, reload and public template parity.
- [x] Fix section draft loading/Cancel, headings, add/remove/Undo, main action selection, section icons and preview hero backgrounds; keep unsupported controls out of the UI.
- [x] Check classic uploads/text/logo/layout; check templates apply/Undo/Keep my colours, Phone/Tablet, tap-to-edit, Copy link/QR/NFC/networking and selected phone-sheet flows.
- [x] Tests and build pass; no migration, storage configuration or email changes.
- [ ] Full control-by-control sweep not certified: saved palette/style pack, all template-specific settings and every phone flow still require separate checks; inconsistent/overlapping harness results were discarded.
- [ ] Second-card creation, switching, make main and deletion require the owner's permission to lift the one-card constraint.

# Push notifications (2026-12-31)
- [x] Secure VAPID keys, account/request devices, preferences, quiet hours, event queue and bell alerts.
- [x] Dashboard opt-in, Settings > Notifications, optional request opt-in, live-only notification worker and tap routing.
- [x] Admin > Notifications: preview, audience counts, confirmation, schedule/cancel/history and locked three-per-UTC-day cap.
- [x] Hourly managed callback (owner confirmed); real browser delivery, signed-out request proof, admin denial, audience counts, schedule/cancel, dead-device and quiet-hour checks.
- [x] Test app data removed; temporary auth test user is removed by the platform when the turn ends.
- [x] All 1,671 tests pass; published build and latest typecheck pass. Changes saved for publishing.

# Trust panel (2027-01-01)
- [x] Settings > Trust for paid plans (licence, insurance, private documents, statuses); locked on Free.
- [x] Admin > Trust reviews: queue, document view, approve / send back with a reason, history; bell and phone alerts; expiry reminders on the hourly check.
- [x] Trust panel on all six Premium designs, editor row and preview tap; downgrade hides it.
- [x] Live checks with example.com test accounts (plan gate, document privacy, admin-only review, expiry, thresholds, alerts) and browser checks at 390 and 320px; test data and files removed.

# Public Trust document viewing
- [x] Add per-document sharing consent and server checks for approved copies on live paid cards.
- [x] Make shared Trust tiles open a document viewer; keep originals private.
- [x] Test access rules, desktop and phone viewing, and deploy the Trust update.

# AI receptionist (batch 1)
- [x] Public card button and chat, server function, lead capture with transcript, push and bell alert.
- [x] Editor panel, dashboard card, plan caps, 30-day clean-up, visitor limit (owner confirmed the home-made limiter).
- [ ] Cards have no FAQ section; the owner decides whether to add one (extra notes cover it for now).

# Card fix pack (2027-01-01)
- [x] 1. Trust panel and other late sections always become visible; test.
- [x] 2. Trust tiles open a details sheet.
- [x] 3. Service icons: whole-word matches, neutral default, per-service pick; tests.
- [x] 4. Admin screenshot button off public cards.
- [x] 5. One brand logo per pro used everywhere, columns kept in sync.
- [x] 6. Automatic logo clean-up on paid plans (transparent, white, dark, contrast pick, undo).
- [x] Checks: Gary's card at 375px, three sample logos with an example.com account, all tests.
- [ ] Not checked: a real email carrying the logo, a live invoice or estimate page, Gary's own admin view. Old unused brand-kit logo file left in storage; Gary's logo has no cleaned copies until he runs the clean-up.

# Photo quote and booking deposits (batch 2, 2027-01-01)
- [x] Photo quote: card block on every layout, private photos, lead with alert, contact page photos, Reply with estimate, AI summary for the pro.
- [x] Deposits: settings, per-service choice, booking step, Deposit pending / received, apply to invoice, hourly reminder and optional auto-cancel.
- [x] Live checks with example.com test accounts (customer, pro, another pro, Free); test data and files removed.
- [ ] Not checked live: the hourly deposit reminder and auto-cancel (no way to run the hourly check by hand), a real payment on PayPal or Stripe, the emailed invoice page showing the deposit, a real phone camera. The reference "PremSignature" file was not attached, so the block follows each design's own style.
- [ ] Photos of requests that were started but never sent stay in private storage; a clean-up was not asked for.


# Batch 3: review booster and batch 2 clean-ups
- [x] Quote requests saved by the server only; direct visitor insert removed; test added.
- [x] Photo-quote uploads never sent are deleted after 24 hours from the hourly check; selection test added.
- [x] Review booster: Settings > Reviews, queue on completed booking or job, 90-day rule, unsubscribes, Free refused, review page, dashboard counts, 5-star hook.
- [ ] The older automatic follow-up email job is refused on every run (it was already failing before this batch); waits on the owner saying whether to repair it.
- [ ] Real delivery of a review request to a real inbox not tested (needs the owner to name a test address).
