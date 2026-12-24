# The Face & The Crown Live Show · Multi-page demo

**Status:** Legacy fictional contestant fixtures and simulated voting/staff tools remain. The `/register` flow collects application details and uses Paystack test checkout only; this staging build is **not** production-ready and must use test data only.

## URLs and separation

- Public new platform review: https://tftc-platform-dev.vercel.app/
- Existing Benjamin single-page reference: https://tftc-live-show-demo-pp074s3w9-koriai.vercel.app/
- Existing primary TFTC site: https://tftc-live-show-demo.vercel.app/
- Git branch: `ft-apply-design-system`
- Vercel project: `tftc-platform-dev`
- Supabase project: `Gospel Battle Wits Staging` (`elbxauxowdqbeqkvfhym`)

These three website URLs remain distinct. **Do not merge or assign the new platform to the main TFTC site without explicit user approval.** The stable new development alias is reassigned manually after a tested build; Git previews build automatically but do not automatically update that alias.

## Multi-page structure

Public: `/`, `/contestants`, `/contestant/TFTC-0057`, `/leaderboard`, `/finalists`, `/about`, `/rules`, `/privacy`, `/contact`.

Contestants: `/register` (Paystack test-mode application), `/login`, `/dashboard` (authenticated account or legacy access-code account); `/dashboard?code=TFTC-0057` (public sample persona preview, not private login).

Admin: `/admin/login`, `/admin` (private staff **demo** access code).

## What's implemented

- TFTC visual system v2: near-black canvas, charcoal panels, warm gold primary actions, light typography and restrained green/red status colours. See [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md); reference images are retained in `design-references/`.
- 26 initial fictional contestants plus publicly registered **fictional** demo entries. The public directory supports search by name/ID, category and city filters, sorting, zero-results handling and shareable profile links. Individual profiles show eligibility, rank and a clearly labeled nonfunctional audition-media placeholder.
- Official demo bundles: 1=₦50, 11=₦500, 25=₦1,000, 70=₦2,500, 155=₦5,000, 325=₦10,000.
- A guarded Supabase Edge Function and atomic Postgres function credit **shared** mock vote totals, log unique transaction references, prevent retry double-credit, and enforce rate limits. Failed mock transactions credit zero votes.
- Provisional public leaderboard and Top 20, refreshed approximately every 10 seconds when open. Ties prefer the earlier last-credit timestamp.
- The current `/register` flow accepts ordinary email addresses and creates a pending application only after server-side verification of a ₦2,000 Paystack test transaction. Legal name, date of birth, phone and consent data are stored in a service-role-only table; public profile fields stay hidden pending staff approval. Test transactions do not collect the fee. Older demo registrations and fictional fixture records remain separate.
- Separate access-code contestant dashboard with Overview, Voting activity and My profile tabs. It displays vote totals, rank, recent mock transaction history (credited and declined), registration date, and shareable voting URL. Registered fictional entrants can edit their own public stage name, city, state, category and bio through a guarded RPC. Sample personas remain clearly marked.
- Separate staff demonstration using a private code not published in Git or the website. The code is stored as a hash in Supabase. A staff visitor can see mock statistics, transaction logs and activity, edit fictional stage names/city/bio, suspend/disqualify/restore contestants, freeze/resume voting, change phases and export dummy JSON.
- RLS on all exposed tables; browser roles cannot directly write vote ledger or staff actions. Edge Functions check a publishable app key and only invoke restricted service-role RPCs. The high-entropy staff and contestant codes are demo controls, **not** production authentication.

## Tests performed (2026-11-04)

- Shared mock voting: Minister Amara 3,420 → 3,421 with exactly one credited vote.
- Failed mock payment: 11-vote failure credited zero.
- Mock registration created TFTC-0057, then its access-code dashboard loaded at rank #27.
- Second browser credited 11 votes to TFTC-0057; first browser dashboard showed 11 votes and one transaction.
- Staff login accepted the private code and rejected a wrong code.
- Staff disqualified and restored TFTC-0057; final status `approved`.
- Staff froze voting; a new mock vote was rejected with "Demo voting is closed"; voting subsequently unfrozen and phase reset to `voting`.
- Transaction, registration and access-code SQL tests used a rollback to leave no test records; browser tests did create three permanent dummy vote transactions and one fictional registration.
- Supabase security advisor reports only informational "RLS enabled, no policy" notices on internal service-only tables, which deliberately deny public access.
- The new development review URL is public without Vercel Authentication; the original review and primary TFTC site have not been overwritten.

## Pass 1 acceptance tests (2026-11-04)

- [x] Directory search `TFTC-0057` returned only Demo Ada Test.
- [x] Gospel songwriter category filter returned 11 matching entries; Lagos city filter returned two matching entries at the time of testing.
- [x] Public contestant profile showed rank, sample biography, sharing actions and an explicitly labeled audition placeholder.
- [x] Created fictional contestant TFTC-0058 with simulated registration.
- [x] Opened TFTC-0058 dashboard with 0 initial votes; Overview, Voting activity and My profile tabs loaded.
- [x] Edited TFTC-0058's name, city, state, category and bio; the public profile showed the updated details.
- [x] Recorded a credited 11-vote and declined 1-vote mock transaction via the guarded database function, preserving competition phase using a transaction.
- [x] The dashboard showed 11 votes, 1 successful transaction and both sample receipts with correct success/failure.
- [x] Unauthorized direct public execution of the profile-editing RPC denied (anon/authenticated false; service role true).
- [ ] Full 375px browser and device layout testing. The automated mobile walkthrough timed out; no pass is claimed.

**Shared review state:** Another demo session left the competition phase as `finale` and TFTC-0014 (Minister Amara) `disqualified`. We deliberately did not silently alter these states. These settings block new voting and remove that contestant from public listings until staff restores them. Staff can change the demo phase to `voting` when testing payments.

## Remaining acceptance and future-production work

- [ ] Real-device mobile, tablet, desktop and keyboard QA. The latest automated mobile walkthrough timed out.
- [ ] Underage, empty-field, invalid access-code and registration failure browser edge cases.
- [ ] Full staff edit/profile and phase-switch QA; transaction export QA.
- [ ] Complete consent/media agreement and confirmed organizer contact information.
- [x] Contestant dashboard transaction details and fictional public profile editing, including role-specific access-code checks.
- [ ] Additional account settings and stronger authenticated identity for production.
- [x] User-per-person Supabase Auth for email/password accounts.
- [ ] Production admin RBAC/2FA; staff access remains a demo control.
- [ ] Production payment processing: live registration and voting payments, settlement/refund reconciliation, operational monitoring, anti-abuse controls and support workflows. The current Paystack registration path is test-key-only; votes remain simulated.

## Setup

`npm install`, then `npm run dev` in `tftc-platform/`. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and a `pk_test_...` `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` in local `.env.local`. The connected Supabase project is staging; use test data only. Never place Supabase secret or service-role keys in browser-exposed configuration.

### Paystack registration test mode

The registration form collects applicant details and has a Paystack test checkout for the fixed ₦2,000 registration fee. The browser uses a test public key; the Supabase Edge Function requires an `sk_test_` secret key, creates the checkout server-side, verifies the transaction with Paystack before creating an application, and validates signed `charge.success` webhooks. A failed, cancelled or unverified checkout creates no application. Legal name, date of birth and phone are stored in a service-role-only table; public profile fields remain hidden until staff approval. Test transactions are not payment and must not be used to approve real event entry.

To enable sandbox checkout:

1. Add your Paystack **test public key** as `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_test_...` in local `.env.local`. Do not send keys in chat or commit them.
2. Deploy the new `20261221000000_paystack_registration_test.sql` migration and `tftc-paystack-register` Edge Function to a **test/staging** Supabase project. `npm run supabase:deploy` includes both, but has remote side effects; review the target project before running it.
3. Configure `PAYSTACK_SECRET_KEY` as an Edge Function secret using an `sk_test_...` key. The function rejects live keys. Configure Paystack's webhook URL as `https://<project-ref>.supabase.co/functions/v1/tftc-paystack-register`; the signature is verified using that same test secret.
4. Run the app on `http://localhost:3000` and select **Continue to Paystack**. The account/application is created only after the server verifies a successful test transaction; returning from checkout alone does not create an application.

This is not approval for live charges. The pay-vote flow remains simulated. The test checkout does not collect the registration fee. Do not deploy the current test-mode configuration for production registration; live charges, email verification, retention/deletion workflows, authenticated staff review, reconciliation and operational support still require implementation and verification.

### Supabase deployment

The database migration and Edge Function source are stored in `supabase/`. To deploy the shared demo backend:

1. In PowerShell, load the local CLI token without printing it: `$env:SUPABASE_ACCESS_TOKEN = (Get-Content .env.local | Where-Object { $_ -match '^NEXT_PRIVATE_SUPABASE_TOKEN=' } | Select-Object -First 1).Split('=', 2)[1]`. The CLI personal access token is different from the project's publishable or secret API key.
2. Run `npm run supabase:link`.
3. Run `npm run supabase:db-push`.
4. Run `npm run supabase:deploy` to push the migration and deploy the contestant registration/login functions.

Configure `TFTC_PUBLISHABLE_KEYS` as an Edge Function secret using `{"default":"<publishable-key>"}`. Supabase supplies `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions automatically; do not copy a `sb_secret_` API key into that variable.

No real payments, emails or SMS are sent from this demo, and it must not be used for actual contestants' personal data.

## Gradual-build UX and external-media enhancement (staged release candidate)

The TFTC design uses the charcoal-and-gold system documented in [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md). No cinematic homepage is included.

- Public visitor: discover fictional contestants, view illustrated stand-in portraits, share a unique /contestant/TFTC-XXXX profile URL, watch an approved YouTube link in a privacy-enhanced player after clicking, or open an approved SoundCloud link. The empty state is intentional if no media has been approved.
- Supporter: select one of six fixed voting bundles, see fictional supporter detail fields (browser-only), simulate a successful or failed checkout and check public ranking. No payment, email or SMS is sent, and no real voter data is stored.
- Contestant: test-mode application with email/password account, private applicant details and staff-review status. Existing fictional demo accounts retain their legacy access-code login, profile editor, vote history and external media submission. Only YouTube or SoundCloud links are accepted, not video file uploads.
- Staff: temporary review shortcut in public navigation (must be removed before launch), separate admin layout, tabbed studio, status and phase confirmation, media moderation, reporting and CSV samples, plus logout. A media link is public only after a staff member approves it.
- Storage: contestant_media table in Supabase uses RLS. The public role can only read approved items. All changes run through Edge Functions and privileged RPCs with validated demo access codes. This is not real Supabase Auth and not suitable for production financial processing.
- Video uploads are deliberately excluded. Brief v3 requires a contestant photo, but no mandatory video-upload registration field; a production photo upload still needs private storage, file validation, moderation, and approved media-rights terms.

Acceptance required after deployment: mobile & desktop screenshot review, test-mode registration and email/password login/logout using test data, six mock voting bundles and zero-credit failure, pending YouTube submission, staff approval, public performance reveal, invalid/duplicate URL rejection, admin status/phase controls, CSV file content checks, and browser console check. Do not represent these as passed until observed.


## Pre-Benjamin acceptance: social previews, CSV tests and development QA

- Public contestant URLs generate a unique page title, description, canonical stable preview URL, Twitter summary card, and 1200×630 Open Graph PNG for WhatsApp, LinkedIn and other supported social apps. The artwork is clean and non-cinematic. The preview remains explicitly fictional.
- `/api/social-card?code=TFTC-0014` validates the contestant ID and returns 404 for invalid or unavailable contestants.
- Profiles, directory shares and successful demo voting receipts provide accurate contestant links and a WhatsApp sharing action. No messages are automatically sent.
- Admin CSV reports use the same `lib/csv-utils.mjs` formatter tested by Node's built-in test runner. Cells are quoted, UTF-8 BOM and CRLF are retained, and formula-like values are safely prefixed.
- From `tftc-platform/`, run `npm run test:unit` for the share and export regression tests. For a verified Vercel preview, set `TFTC_TEST_BASE=https://<authorized-preview>.vercel.app` and run `npm run test:smoke`.
- A staged staff browser fixture validates the UI without changing actual contestant status or competition settings. It **does not** replace authenticated integration testing. End-to-end staff authorization, downloaded CSV byte inspection, phase controls and rollback remain acceptance checks where untested.
- Production constraints remain: no real payments or outbound messaging; no `main` merge, plan changes, or production release. Real photo uploads and authentication are future blocks.

## Contestant registration and legacy account access

New applications use an email and password instead of a displayed UUID access code. Ordinary valid email addresses are accepted. The email and password are handled by **Supabase Authentication**; passwords are not stored in TFTC Postgres tables.

- The `/register` form collects applicant details, consent and a password 12 to 72 characters long containing letters and numbers. It requires a Paystack test checkout; the server verifies the fixed ₦2,000 test transaction before creating the test Auth account and pending application. No live key is accepted and no real payment is processed.
- This build is connected to staging and the linked Content & Media Agreement is still marked as a draft. Use test data only; do not enter real applicant personal data or treat a test application as an official entry.
- Supabase password session tokens support sign-in, refresh, profile editing, media submission, account-only dashboards and sign-out. The public browser receives a publishable key, never the service-role key. The separate tftc-demo-auth Edge Function verifies each bearer token against the Auth service and uses service-role-only RPCs to enforce ownership.
- Existing demonstration accounts and their hashed access codes are preserved. The login page offers an optional migration using an existing private access code plus email/password; that legacy demonstration path remains separate from `/register`.
- Password recovery UI is available, but end-to-end delivery is unverified because the SendGrid sender/domain and SMTP credentials are not configured. Verify delivery, redirect URLs and password reset before relying on recovery in production.
- Staff demo authentication is unchanged. Production and `main` are unchanged. Voting payments remain simulated; registration can use the Paystack sandbox only.
- RLS and function privileges block direct client access to the privileged owner lookup and update RPCs.
