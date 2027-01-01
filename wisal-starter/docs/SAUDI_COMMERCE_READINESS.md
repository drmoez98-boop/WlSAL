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
- [ ] Supabase leaked-password protection remains disabled because the project is on the Free plan; Supabase documents the control as Pro and above. No plan upgrade or billing change is authorized. Keep this limitation documented and apply the available compensating controls.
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


## 16. Engineering continuation snapshot — 2026-12-31 (internal branch only)

This addendum records code-review findings and must not be read as a release approval.

### Security hardening under review (not merged; tests not yet run)
- A non-production branch, `security/api-request-body-limits`, adds bounded streaming JSON parsing and strict UTF-8 validation to order-status updates, admin product-image approval, customer local-request intake, supplier product creation, admin local-request updates, and order creation parsing. It also corrects numeric `Content-Length` validation and extends source-contract tests.
- A separate branch, `security/supplier-product-update-body-limit`, adds a 16 KiB streaming body limit and strict UTF-8 parsing to supplier product updates, replacing unbounded `request.json()`.
- These changes have not been merged, deployed, or executed through CI. Review branch diffs and run the complete workflow before considering them accepted.

### Additional code-review findings
- The main-branch supplier product creation and admin local-request update parsers had bounded streams but used permissive UTF-8 decoding and permissive numeric header parsing; branch hardening addresses both.
- The main-branch order creation parser was stream-bounded but used permissive UTF-8 decoding; branch hardening makes decoding fatal on malformed UTF-8.
- Delivery status normalization and transition guards exist, but no licensed courier provider, verified service-area coverage, quote, contract, credentials, or dispatch integration has been supplied. Therefore delivery remains an adapter/interface foundation, not an operational delivery service.
- The customer notification outbox is in-app only and restricted to delivery-progress/completion events; no external SMS, email, or WhatsApp delivery is configured. This matches the current limited-contact rule but requires hosted acceptance tests.
- The current public privacy and terms pages explicitly describe themselves as preliminary and require legal review and completion of the actual operator identity, data retention/rights, complaint, refund, tax, invoice, and seller-of-record details before commercial use.
- Double-entry journal, Tap capture/refund, and immutable order-cost snapshot SQL files dated 2027-01-01 are repository-only future migrations at this snapshot. They are not in the live migration history and must not be applied to production without schema reconciliation, isolated PostgreSQL tests, backup/restore verification, and explicit approval.
- Refund RPC review: both the admin refund route and refund webhook pass the seven named arguments required by the repository-only future refund migration. This is a source-level match only; the migration remains unapplied and still needs isolated database execution tests.

### Explicit hold points
- No PR creation/merge or Vercel action while deployment work is frozen.
- No production migrations, checkout activation, customer order intake, real refunds, supplier payouts, or courier dispatch.
- Leaked-password protection remains a Supabase Auth configuration blocker; the current Security Advisor reports it disabled.
- The private payment tables intentionally remain inaccessible to browser roles; do not add permissive RLS policies merely to silence informational advisor findings.


## 19. Current engineering and internal-operations status — 2027-01-01

This section supersedes older deployment/test snapshots above where they conflict. It records engineering evidence only; it is not a legal, tax, provider, or launch approval.

### Internal functions available in the application code
- [x] Administrator authentication and role verification, supplier application review, supplier approval/rejection, product moderation, storefront pricing/cost review, and product image moderation.
- [x] Supplier sign-in, profile editing, product draft creation/update, stock entry, and image submission. Product publication remains an administrator-controlled action.
- [x] Restaurant partner onboarding and marketplace supplier onboarding are the only active partner types for the current launch. Standalone grocery is deferred: new grocery registration, local-request intake, product-draft creation/update, and draft-image upload are closed. Legacy grocery records remain available for administrative history and are not deleted.
- [x] Administrator review of local customer service requests, status changes, and private internal notes. This workflow is manual; it does not confirm a merchant, create a paid order, dispatch a courier, or collect money.
- [x] Administrator order and supplier fulfillment status panels, subject to the payment/status rules enforced by server routes.
- [x] Read-only finance and reconciliation dashboard; it does not post, collect, refund, or pay out from the dashboard.

### Latest automated evidence
- [x] PR #155 merged to main as `e8b80b26a322a86c63f1d98c5c3d1e67800e180149a524f4119433331efc0f29`.
- [x] PR #155 GitHub Actions run #513 succeeded: migration-version guard, ESLint, regression tests, delivery tests, Next.js build, disposable PostgreSQL concurrency tests, and backup/restore smoke test.
- [x] Supabase project status was read as `ACTIVE_HEALTHY`; security advisor still reports one warning: leaked-password protection disabled.
- [ ] The current Supabase Free plan does not include leaked-password protection (Supabase documents Pro and above). Do not upgrade or incur charges without owner approval; retain this as a documented security limitation and use strong password requirements, email verification, and administrative MFA where available.
- [ ] Full ordered migration-chain rehearsal against a disposable Supabase-compatible baseline remains outstanding. Existing CI PostgreSQL tests apply selected migrations and do not prove every historical migration can be replayed from an empty Supabase baseline.
- [ ] Hosted authentication and role-isolation acceptance remains outstanding because the latest Vercel deployment status is rate-limited. CI success is not a hosted deployment.
- [ ] Vercel environment-variable values and the live production deployment have not been independently verified from the available connection.

### Transaction and release boundary
- Customer order intake requires both `WISAL_LAUNCH_APPROVED=true` and `WISAL_ORDER_INTAKE_ENABLED=true`.
- Local service-request intake requires both `WISAL_LAUNCH_APPROVED=true` and `WISAL_LOCAL_REQUEST_INTAKE_ENABLED=true`.
- The example environment file keeps all three flags false. Do not enable them for production until legal entity, banking, merchant approval, supplier/merchant contracts, delivery coverage, customer terms/privacy/refund policies, support procedures, and explicit owner launch approval are all confirmed.
- Real collection, refunds, supplier payouts, split settlement, and courier dispatch remain disabled. Internal dashboard availability does not authorize customer transactions.


## 20. Verified financial hardening and main CI — 2027-01-01

This update supersedes the older repository-only financial migration statements in Sections 16 and 19 where they conflict. It remains an engineering status record, not authorization to trade.

### Production database work completed and verified
- [x] Applied the balanced double-entry journal foundation, with immutable posted journals and a balanced posting RPC.
- [x] Applied sandbox Tap capture journal posting. Captured funds are held in a customer-funds-awaiting-allocation liability; supplier/WISAL/delivery/tax allocations and payouts are not automated.
- [x] Applied sandbox refund reservation and provider-state processing, plus a guard that makes refund snapshots immutable and prevents completed refund states from moving backwards.
- [x] Applied immutable private order-item cost snapshots and restored idempotent same-key checkout around the cost-aware order creator.
- [x] Applied monotonic Tap charge-event handling so stale provider events cannot downgrade captured, partially refunded, refunded, or disputed states.
- [x] Read-after-write verification confirmed RLS on all internal financial tables, no table privileges for anon/authenticated, service-role-only table access, and intended service-role-only RPC entry points. No payment, refund, or journal rows existed during verification.
- [x] The live migration ledger contains 48 entries. Repository migration inventory is 50 files; historical aliases and a superseded storefront-read migration explain filename-only differences. Do not replay old files by name or bulk-apply the directory.

### Automated evidence
- [x] PR #166 merged to main as `8725e933a5d2ab09c35af795c2134da84a1715123ad9c4b54bf84a6b8a3de034`.
- [x] PR validation run #543 passed build/lint/regression/delivery tests and the disposable PostgreSQL concurrency, backup/restore, capture/journal/refund integration checks.
- [x] Main push CI run #544 passed both build and concurrency-integration jobs.
- [x] Vercel preview for PR #166 was Ready; this does not prove the production domain is deployed or that hosted sign-in/role flows work.

### Remaining release blockers
- [ ] Supabase Auth leaked-password protection remains disabled. Supabase documents this feature as Pro plan or above; no plan upgrade or billing change was made.
- [ ] Full clean-room migration-chain rehearsal remains outstanding because the repository does not yet contain a complete baseline schema migration. Current PostgreSQL CI runs selected migration sequences against disposable fixtures, not every migration from an empty Supabase-compatible baseline.
- [ ] Confirm actual Vercel environment flags in the owner console. Do not expose or paste secret values. The repository example keeps `WISAL_LAUNCH_APPROVED`, `WISAL_ORDER_INTAKE_ENABLED`, and `WISAL_LOCAL_REQUEST_INTAKE_ENABLED` false, with Tap sandbox credentials blank.
- [ ] Complete hosted signup, email confirmation, login, password recovery, logout, and customer/supplier/admin role-isolation acceptance on a verified deployment.
- [ ] Complete legal entity, bank, merchant underwriting, supplier/merchant contracts, delivery partner coverage/contracts, customer disclosures, tax, privacy, support, and operational sign-off before the owner authorizes launch.

### Transaction boundary remains unchanged
Customer order intake and local service-request intake remain behind independent dual flags and must stay closed. Tap application routes are sandbox-only and require explicit sandbox configuration; no live Tap mode is implemented. No real collection, refund, supplier payout, split settlement, or courier dispatch is enabled.


### Additional operational verification — 2027-01-01
- [x] The unpaid-order reservation expiry job is active every five minutes; the five most recent cron runs succeeded.
- [x] Production still has zero customer orders, order items, local service requests, payment intents/events/refunds, payment-ledger entries, and double-entry journal rows.


## 21. Supplier product privacy deployment gate — 2027-01-01

- [x] PR #168 merged to main; supplier product listing now uses an authenticated server endpoint scoped to the exact supplier owner. GitHub Actions PR run #553 and main run #554 both passed build and PostgreSQL integration jobs.
- [x] A migration was added to revoke authenticated browser access to raw supplier product identifiers, source names/descriptions/prices/images, while preserving the safe storefront view.
- [ ] The migration is **not yet applied to production** because Vercel preview for PR #168 failed with the Free-plan daily deployment limit. The currently hosted supplier dashboard may still depend on the existing raw-column grants; do not revoke them before the new app deployment is verified.
- [x] Production read-only check found zero active, priced products at the time of verification. The raw authenticated column grants remain present until the deployment-gated migration is applied.
- [ ] Once Vercel deployment is available: deploy main, verify the supplier's own product list and customer storefront, apply the privacy migration, then verify authenticated raw-column denial and storefront-view access.
- [ ] Repository migration inventory is 51 files; live Supabase ledger is 48 entries until this one gated migration is applied. No bulk migration replay.
