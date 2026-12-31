# WISAL — Saudi Commerce Readiness Checklist

> Internal planning checklist, not legal advice or a declaration of compliance. WISAL must not accept real orders or money until the responsible Saudi entity and qualified advisers confirm the applicable requirements.

## 1. Business identity and platform role — BLOCKER

- [ ] Confirm the actual Saudi contracting entity and authorized signatory.
- [ ] Confirm whether WISAL acts as marketplace intermediary, agent, reseller, or another legally accurate role; align customer terms, supplier agreements, invoices, refunds, and payment settlement with that role.
- [ ] Confirm the responsible operator's commercial registration / applicable e-commerce authentication route and display the required identity details.
- [ ] Confirm that the person operating and controlling the platform is legally authorized to do so. Do not rely on nominee or paper-only ownership arrangements.

## 2. Customer-facing disclosures — BLOCKER BEFORE TRANSACTIONS

- [ ] Publish the operator's legal name, business address, and effective contact channels.
- [ ] Display commercial registration / official e-store authentication details and tax number when applicable.
- [ ] Publish clear privacy and personal-data handling notices.
- [ ] Publish complaint intake and escalation procedures.
- [ ] Publish exchange, return, cancellation, and refund policies, including any lawful exceptions.
- [ ] Before an order is concluded, disclose the product/service's essential characteristics, total payable price, all applicable fees/taxes/delivery charges, payment method, delivery/execution arrangements, and warranty information when applicable.
- [ ] Provide a transaction invoice/receipt with the legally required details.
- [ ] Ensure advertising is accurate and does not mislead customers.

## 3. Supplier and merchant controls

- [ ] Verify supplier identity, business eligibility, product authenticity, required permits, and right to sell in each target category/market.
- [ ] Execute supplier terms defining seller-of-record, fulfillment, stock accuracy, product quality, returns, complaints, recalls, taxes, and liability.
- [ ] Keep supplier source identity, supply prices, and internal margin data private from customers.
- [ ] Require WISAL approval before supplier accounts or products become publicly active.
- [ ] Record consent and maintain an auditable history of supplier approvals and product changes.

## 4. Pricing and finance

- [x] No platform commission percentage is approved for launch; do not calculate, display, or deduct a percentage-based WISAL commission unless the owner approves a new written policy.
- [ ] Define the platform's approved revenue model, who charges the customer, who issues the invoice, who bears payment fees, and how refunds, chargebacks, tax adjustments, and supplier payables are reconciled.
- [ ] Ensure the customer sees the complete payable amount before confirming an order.
- [ ] Do not activate checkout while delivery and tax totals are incomplete.
- [ ] Do not enable live collection, split settlement, refunds, or supplier transfers until the provider, bank, legal entity, and compliance approvals are documented and sandbox tests pass.

## 5. Privacy, security, and operations

- [ ] Test row-level security separately as anonymous visitor, customer, supplier, and administrator.
- [ ] Confirm service-role secrets remain server-side and are never exposed to browser bundles or public environment variables.
- [ ] Verify customer data access, retention, deletion, consent, and incident-response procedures against applicable Saudi privacy requirements.
- [ ] Test complaint handling, order status communications, delivery exceptions, cancellation, refunds, and customer support escalation.
- [ ] Confirm Arabic and English customer disclosures are consistent; provide Chinese supplier onboarding without changing customer-facing legal disclosures.

## 6. Release gates

- [ ] Complete a production database backup and reviewed migration plan.
- [ ] Pass CI/build, accessibility, responsive-device, and end-to-end tests.
- [ ] Verify public catalog responses reveal no supplier IDs, source URLs, supply prices, or internal costs.
- [ ] Complete legal, tax, payment-provider, delivery, and operational sign-off for the first launch market.
- [ ] Obtain explicit owner approval before any production migration or real-money activation.

## Official Saudi references

- Board of Experts at the Bureau of Experts: [E-Commerce Law](https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/360de590-0286-4fa5-a243-aa9100c31979/1).
- Ministry of Commerce: [Consumer Guide](https://mc.gov.sa/ar/guides/customerguide/Documents/MCIDoc.pdf), including the e-store display requirements.
- Ministry of Commerce: [E-store evaluation standards announcement](https://mc.gov.sa/en/mediacenter/News/Pages/09-09-25-01.aspx).

Re-check the current official text and any applicable implementing regulations with qualified Saudi counsel before launch.


## 7. Verified engineering state — 2026-12-31

The following is an engineering status snapshot, not legal approval or permission to transact.

### Completed and verified
- [x] Server-side customer order creation and stock reservation foundation is migrated; unpaid reservations expire automatically. This does not activate customer checkout or payment collection.
- [x] Tap integration remains sandbox-only. Late captures on cancelled orders are retained for reconciliation and do not restore or confirm the cancelled order.
- [x] Customer notification outbox is in-app only and limited to shipped/delivered delivery progress. No confirmation, preparation, cancellation, email, SMS, or WhatsApp message is sent.
- [x] Admin supplier/product operations now use a server-only API that verifies the bearer session and admin role before using the service-role client.
- [x] Four legacy admin SECURITY DEFINER RPCs are no longer executable by PUBLIC, anon, or authenticated browser roles. The two RLS helper functions now run as SECURITY INVOKER.
- [x] Duplicate order notification triggers were consolidated. Transactional verification confirmed exactly one in-app event for each shipped/delivered transition and no events for confirmation/cancellation.
- [x] The order-history foreign-key indexes identified by the database advisor were added.
- [x] Latest merged-main GitHub Actions run #335 passed ESLint, automated tests, delivery tests, and the Next.js production build.

### Remaining technical / platform blockers
- [ ] Supabase leaked-password protection remains disabled. Supabase documents this feature as available on the Pro plan and above; it must be enabled in Authentication settings after the project plan is upgraded. Do not treat a successful code build as a substitute.
- [ ] Vercel Preview/Production deployment is blocked by the Free-plan daily deployment cap (`api-deployments-free-per-day`). Do not repeatedly retry or upgrade without owner approval. Hosted auth, customer, supplier, and admin flows remain unverified.
- [ ] Complete live signup, email confirmation, login, password recovery, logout, and role-isolation tests when a Preview deployment is available.
- [ ] Complete a disposable-database end-to-end matrix for customer A/B, supplier A/B, and admin, including concurrent last-unit stock reservation, idempotent retries, expiry, and notification isolation.
- [ ] Complete a reviewed production backup/restore rehearsal and record the recovery procedure.
- [ ] Finish legal, tax, payment-provider, delivery-partner, and customer-disclosure sign-off before enabling transactions.

### Current production data and financial safety
- Verified row counts at this snapshot: orders = 0; payment intents = 0; payment events = 0; payment ledger entries = 0; customer notifications = 0.
- No real payment collection, refund, supplier payout, split settlement, or courier dispatch is enabled.
- No percentage commission is approved. Do not revive the historical 3% migration; current pricing remains supplier supply price plus approved landed costs plus WISAL margin.
- Customer-visible catalog and notification content must continue to exclude supplier identities, source URLs, supplier prices, and internal margin data.

### Supabase advisor interpretation
- The six authenticated SECURITY DEFINER findings were cleared by moving the RLS helpers to SECURITY INVOKER and revoking browser execution from the four privileged legacy admin RPCs.
- The two unindexed order-history foreign keys were indexed.
- Four RLS-enabled/no-policy informational findings remain on private order history and payment tables. These tables are intentionally service-role-only; do not add broad browser policies to silence the advisor.
- Unused-index findings are informational on a database with no live order traffic; review after real workload measurements rather than dropping indexes pre-launch.


## 15. Launch hold and additional CI hardening — 2026-12-31

- [x] Customer account signup/login/password-recovery UI and strict callback allowlist are merged to `main` (PR #118, commit `725ac9eb47a5473684b92d648981d6aabe7918e227d119f6d126e1b14445d449`). The exact main push build completed successfully (run `52988115988`).
- [ ] Hosted Supabase Auth acceptance is still pending; no real user sign-up, email, or password reset was performed.
- [x] PR #124 was squash-merged as commit `8090dfbbc51be7ab1a755a3cc44062c2b4dae082f3c46feed8d2b36072132d80`; local customer service-request intake now also fails closed unless `WISAL_LOCAL_REQUEST_INTAKE_ENABLED` is explicitly `true`.
- [x] Order creation remains fail-closed behind `WISAL_ORDER_INTAKE_ENABLED` (PR #123 merged).
- [x] Tap checkout code remains sandbox-only behind `WISAL_CHECKOUT_MODE=sandbox`, with provider-side charge verification and signed webhook checks. No live Tap mode or live merchant credentials are configured by this work.
- [x] PR #125 was squash-merged as commit `87cc00e96fe51eaead8bdf5bc0150ffe0451c2fe173b2753196ccf52dc3ddcab`; it adds the concurrency/idempotency migration and PostgreSQL 17 CI harness to `main`. The migration is code only and has NOT been applied to production.
- [ ] Keep all intake flags unset/false until legal registration, tax status, merchant onboarding, delivery contracts, product/partner readiness, support/refund policies, and customer disclosures are completed and separately approved.
- [ ] Production backup/recovery rehearsal and complete disposable Supabase migration-chain validation remain launch blockers.

No real payment collection, refunds, supplier payouts, or courier dispatch has been activated. This engineering readiness work does not constitute legal or commercial authorization to trade.


## 16. Post-preparation verification — 2026-12-31

- [x] PR #118 customer account flow merged; GitHub main build run #52988115988 passed.
- [x] PR #124 local-request fail-closed gate merged. The exact PR build completed successfully; Vercel separately reported the daily deployment cap.
- [x] PR #125 merged the checkout idempotency wrapper migration and PostgreSQL 17 CI harness. Both PR validation jobs passed: ESLint/tests/delivery tests/Next.js build and disposable PostgreSQL same-key concurrency, last-stock race, and pg_dump/pg_restore smoke test.
- [x] The same-key concurrency test returned one order ID to both callers and reserved stock once; the different-key last-unit test allowed exactly one successful order; the disposable restore smoke test passed.
- [x] Production Supabase read-only verification after these merges: orders=0, order_items=0, payment_intents=0, payment_events=0, local_order_requests=0; products=3, active products=0.
- [x] Production checkout RPC remains the original `wisal_create_order_atomic`; `wisal_create_order_atomic_impl` is absent, confirming PR #125 migration has not been applied to production.
- [x] Production unpaid-reservation cron remains active every five minutes.
- [ ] Main push CI for PR #125 merge is still completing; do not call it passed until final run conclusion is success.
- [ ] Vercel daily deployment cap remains active. Successful GitHub builds do not establish that the live site is updated.

The order-intake and local-request gates remain closed unless their separate environment flags are explicitly set to `true`. No live checkout, payment collection, refunds, supplier payouts, or courier dispatch is enabled. Do not set these flags before all legal and operational procedures are complete and separately approved.


## 17. Dual launch-approval gate — 2026-12-31

- [x] PR #126 was squash-merged to `main` as `9c45f70fd4e4bd64a3603fda6964e0974caad94e19dddee105e6d74d82a9fbcb` after both GitHub Actions jobs passed (ESLint, automated tests, delivery tests, Next.js build, PostgreSQL 17 concurrency and backup/restore smoke tests).
- [x] Both customer-facing intake routes now require the independent global flag `WISAL_LAUNCH_APPROVED=true` AND their route-specific flag (`WISAL_ORDER_INTAKE_ENABLED=true` or `WISAL_LOCAL_REQUEST_INTAKE_ENABLED=true`). Missing or non-literal values keep the routes closed with HTTP 503 before auth or database writes.
- [x] No environment variables were enabled by this change. The production database still shows zero orders, order items, payment intents, payment events, and local order requests.
- [ ] The main push build for the PR #126 merge is queued. Vercel still reports deployment rate limiting (retry in 24 hours); no live deployment is confirmed.

Do not set any of the three launch flags until formal legal/tax/merchant/delivery/partner/customer-protection procedures are complete and the owner explicitly approves the launch. A code merge is not launch authorization.


## 18. Owner wait-state narrowed to commercial registration and bank — 2026-12-31

**Operating instruction:** Engineering and platform preparation must continue independently. Do not pause technical work while the owner completes the commercial registration and business bank-account procedures.

### Owner-held external prerequisites
- [ ] Complete the Saudi commercial registration / legally appropriate business registration for the actual operating entity and owner.
- [ ] Open the business bank account in the same entity's legal name and obtain the bank's required verification details.
- [ ] Once those exist, complete payment-provider merchant underwriting and receive the live merchant credentials. This is an external provider approval dependent on the legal entity and bank account; it cannot be fabricated or bypassed by code.

### Engineering work — WISAL team responsibility, not an owner wait-state
- [x] Customer account flow merged; hosted signup, confirmation, login, password recovery and logout acceptance remains to be executed by the engineering operator.
- [x] Customer order and local-service request routes have dual fail-closed launch gates.
- [x] Checkout idempotency and disposable PostgreSQL concurrency/restore tests are merged and passed in CI; production migration remains to be scheduled with a verified backup/recovery procedure.
- [ ] Complete the production migration-chain rehearsal, production backup/recovery rehearsal, and apply the reviewed migration safely.
- [ ] Complete hosted auth acceptance, mail delivery configuration, role/permission and end-to-end checkout tests.
- [ ] Resolve the Vercel deployment rate limit when its retry window expires, deploy the latest main commit, and verify the actual production domain and mobile flows.
- [ ] Complete production observability, alerts, error handling, database retention/backup arrangements, and security retest.
- [ ] Prepare payment-provider integration for immediate credential handoff; verify signed webhooks, server-side payment status, idempotency, refund paths and reconciliation in sandbox before any live credentials are used.
- [ ] Complete merchant onboarding configuration, delivery integration readiness, customer support tooling, privacy/terms/returns disclosures, and production runbooks as implementation work proceeds in parallel.

### Automatic activation sequence after the two owner-held prerequisites
1. Verify the registration and bank account belong to the actual operating entity.
2. Submit/complete the payment provider's merchant verification and receive live credentials.
3. Inject credentials through the hosting provider's secure environment-variable interface (never through chat or source control), run a controlled live verification, and verify signed webhooks.
4. Confirm the technical acceptance suite and operational readiness checks are green.
5. Enable the global launch flag and the relevant route-specific flags only after the owner confirms the official start date.

**Important boundary:** The only owner-held paperwork wait-state tracked here is commercial registration and the business bank account. This does not waive mandatory provider underwriting, applicable licensing, consumer-protection, tax, privacy, or delivery requirements. Those must be satisfied where applicable, and engineering must prepare them in parallel rather than using them as reasons to stop all work. The production system remains fail-closed until the final activation sequence; no live charges or real customer orders are to be initiated early.


## 19. Engineering continuation snapshot — 2027-01-01

This addendum supersedes the older internal-branch notes below this checklist. It records repository and production evidence separately; it is not a launch approval.

### Completed and verified in repository / CI
- [x] PR #138–#143, #146, #149, and #150 are merged to main.
- [x] PR #141–#143 harden request-body limits, strict UTF-8/JSON parsing, atomic order-status updates, and audit history.
- [x] PR #146 adds disposable PostgreSQL coverage for the double-entry journal, Tap capture posting, refund reservation/reversal, idempotency, partial/full refund states, over-refund rejection, and journal immutability.
- [x] PR #149 adds fulfillment-history foreign-key indexes; the migration was applied to production and verified. Supabase Performance Advisor returned no issues at the recorded check.
- [x] PR #150 resolves the duplicate migration version by moving the Tap charge monotonicity migration to `20270101050000`; a CI check now rejects duplicate 14-digit migration versions.
- [x] Main CI run #509 passed migration-version validation, ESLint, automated regression tests, delivery core tests, Next.js build, disposable PostgreSQL concurrency tests, and backup/restore smoke tests.

### Production boundaries verified read-only
- [x] Supabase migration history ends at `20261231211034_index_fulfillment_history_foreign_keys`; PR #150 did not apply any Tap finance migration to production.
- [x] anon/authenticated have no direct privileges on internal payment and audit-history tables. The five RLS-enabled/no-policy INFO findings are intentional fail-closed controls; do not add broad browser policies.
- [x] Customer-facing order intake and local request intake require the shared `WISAL_LAUNCH_APPROVED=true` flag plus their exact route-specific flags: `WISAL_ORDER_INTAKE_ENABLED=true` or `WISAL_LOCAL_REQUEST_INTAKE_ENABLED=true`. Missing or non-literal values keep each route closed with HTTP 503 before authentication/database writes.
- [x] Repository defaults in `.env.example` set all three intake flags to `false`. Actual Vercel environment values are not visible through the current GitHub/Supabase connection and remain unverified.
- [ ] Verify the Vercel values directly in the hosting dashboard; do not infer live values from `.env.example`.
- [ ] Verify `SUPABASE_SERVICE_ROLE_KEY` is stored only as a server-side secret in Vercel. Source code imports the server-only admin client and does not use a `NEXT_PUBLIC_` service-role variable, but hosting configuration is not visible here.
- [ ] Complete hosted customer, supplier, and administrator signup/login/password recovery/role-isolation acceptance when a Preview deployment is available.
- [ ] Resolve Vercel deployment rate limiting and verify the deployed Preview/Production URL.
- [ ] Enable Supabase leaked-password protection if supported by the project plan; the current Security Advisor still reports it disabled.
- [ ] Complete a full ordered migration-chain rehearsal from a Supabase-compatible disposable baseline. Existing CI runs focused migration/SQL integration fixtures and does not yet prove every repository migration replays from a clean baseline.
- [ ] Reconcile repository migration names/versions with the live Supabase migration ledger before any further production migration.

### Finance, delivery, and legal hold
- [ ] Double-entry journal, Tap refund workflow, private order-cost snapshots, and Tap charge monotonicity remain repository/CI capabilities until their migration chain is reconciled, rehearsed, reviewed, and separately approved for deployment.
- [ ] Keep live Tap credentials, live collection, refunds, supplier payouts, split settlement, customer order acceptance, and courier dispatch disabled.
- [ ] Complete Saudi entity/registration/licensing, authorized-signatory KYC, business banking, merchant-provider eligibility, tax/invoice review, supplier agreements, licensed courier agreement, customer terms/privacy/refund disclosures, and operating runbooks.
- [ ] Complete sandbox-only provider capture/refund acceptance and licensed-delivery integration acceptance before considering launch readiness.

No real-money transaction or live customer order intake is authorized by these engineering changes. All release gates remain closed until external prerequisites, hosted acceptance, and explicit owner launch approval are complete.
