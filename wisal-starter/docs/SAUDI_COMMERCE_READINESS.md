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


## 8. Additional verified CI results — 2026-12-31

- [x] GitHub Actions run #354: ESLint, automated regression tests, delivery core tests, Next.js production build, PostgreSQL 17 multi-session checkout integration, and disposable logical backup/restore smoke test all passed.
- [x] GitHub Actions run #355: the same complete set of jobs passed independently.
- [x] Concurrent same-customer/same-request-key calls returned one order ID, created one order, and reserved stock once.
- [x] Concurrent different-key calls competing for the final stock unit resulted in exactly one successful order and stock zero.
- [x] A PostgreSQL logical dump was restored into a second disposable CI database; order count, aggregate stock, and RPC grants matched.
- [ ] These CI checks are not a production Supabase backup or recovery rehearsal, and do not verify the complete Supabase migration chain in a disposable Supabase project.
- [ ] The concurrency wrapper migration remains in an unmerged draft PR and has not been applied to production.
- [ ] Hosted signup/login/password-recovery/logout and authenticated customer/supplier/admin UI flows remain unverified.
- [ ] Production backup remains outstanding. The current Supabase Free plan does not provide automatic daily backups; manual CLI backup requires secure access to the database connection string and encrypted off-CI storage. No production credentials or dump were handled in this work.
- [ ] Supabase leaked-password protection remains unavailable on the current Free plan. Do not upgrade without separate owner approval.
- [ ] Vercel deployment remains blocked by the reported Free-plan daily deployment cap; no further deployment attempt or plan upgrade was made.


## 9. Read-only production verification — 2026-12-31

A read-only check against the linked Supabase production project confirmed:
- Project health: ACTIVE_HEALTHY; PostgreSQL 17.12; organization plan remains Free.
- Current rows: orders=0, order_items=0, payment_intents=0, payment_events=0, payment_ledger_entries=0, order_notification_outbox=0.
- Browser-role access: anon and authenticated have no SELECT on payment_intents or order_status_history.
- Checkout RPC privileges: anon EXECUTE=false; authenticated EXECUTE=false; service_role EXECUTE=true.
- The latest recorded production migration remains `20261231134300_wisal_security_invoker_and_notification_dedupe`. The concurrent-checkout wrapper migration `20261231235900` is not present in the production migration history and has not been applied.
- These are point-in-time counts and privilege checks, not proof of backup/recovery or end-to-end hosted authentication.

The four RLS-enabled/no-policy advisor findings remain on private order/payment tables; direct browser SELECT was verified false for payment_intents and order_status_history. Do not add broad browser policies merely to silence these informational findings.


## 10. Catalog and partner readiness — read-only check, 2026-12-31

The production catalog is not launch-ready yet:
- Approved suppliers: 2, both are `marketplace_supplier`; no restaurant, grocery, or cafe partner records currently exist.
- Products: 3 total, 0 active, 0 currently publishable.
- All 3 products lack a customer-facing price and storefront image; 2 also lack a storefront description. All 3 have an internal supplier supply price.
- Active categories: 8.
- Local order-intake requests: 0.
- No catalog values were edited or published during this audit.

Operational gate: do not activate the marketplace or local-service ordering until an authorized admin reviews supplier/product data, assigns customer prices using the approved cost-plus model, completes customer-safe descriptions/images, and explicitly publishes the eligible listings. Do not expose supplier identity or internal supply costs in the storefront. Restaurant/grocery operations also require real partner onboarding and delivery-company arrangements before activation.


## 11. Extended production RLS and column-privacy audit — 2026-12-31

Read-only Supabase checks confirmed:
- The public storefront view `wisal_storefront_products` exposes only: id, category_id, name, description, price, stock, image_url, created_at.
- Direct table-level SELECT on `products` is not granted to anon or authenticated; storefront reads use the view.
- `supplier_supply_price` is not selectable by anon or authenticated. The customer-facing `customer_price` column privilege exists, but base-table SELECT is not granted; RLS and the storefront view remain the access path.
- Direct SELECT on `suppliers` is not granted to anon; authenticated access is RLS-scoped. Supplier financial entries are authenticated-readable only through the owner/admin policy. Order notification outbox is not directly selectable by authenticated clients.
- RLS policies reviewed for profiles, suppliers, products, orders, order items, categories, local order requests, supplier financial entries, and customer notification outbox. Product submission is restricted to approved supplier ownership and creates inactive drafts with no customer price. Public product policy requires active listing and customer price.
- Private payment tables and order status history have RLS enabled with no client policies and no browser-role SELECT grants; this is intentional isolation, not a reason to add permissive policies.

Outstanding advisor findings:
- Warning: leaked-password protection disabled; current Supabase organization is on Free tier. No plan change was made.
- Four informational RLS/no-policy findings remain on private payment/order-history tables; browser-role table SELECT was checked false for these.
- Twelve unused-index notices remain. No indexes were dropped: current order volume is zero, so usage counters are not sufficient evidence for safe removal.

These checks are metadata/grant/policy audits, not an authenticated end-to-end test with real customer/supplier/admin sessions. Hosted auth and user-isolation acceptance remain open.


## 12. Reservation expiry scheduler verification — 2026-12-31

Read-only production inspection confirmed the unpaid-reservation cleanup is scheduled in Supabase pg_cron:
- Job: `wisal-expire-unpaid-reservations`
- Schedule: every five minutes (`*/5 * * * *`)
- Active: true
- Command: `select public.wisal_expire_unpaid_orders(100);`
- The latest 10 recorded executions all reported `succeeded`; the latest observed execution completed at 2026-12-31 14:50 UTC.

The HTTP fallback endpoint remains protected by `CRON_SECRET`. No cron configuration or production rows were modified during this verification. Successful scheduled execution confirms the scheduler invokes the expiry routine; prior rollback-only tests separately verified unpaid stock release and paid-order exclusion.

## 13. Post-merge verification — 2026-12-31

- [x] PR #123 (fail-closed order-intake guard) was squash-merged to `main` as commit `8d9dc624153811b1f92c746116845e3d8df516bd093072eb019e8c603766cc54`.
- [x] The GitHub Actions push workflow for that exact `main` commit completed successfully (run ID `52986720054`; ESLint, automated regression tests, delivery tests, and Next.js production build).
- [x] PR #120 validation run `52985677137` completed successfully in both jobs: application build/tests and disposable PostgreSQL 17 concurrency plus logical backup/restore smoke tests.
- [ ] PR #120's concurrency wrapper migration remains unmerged and unapplied to production. It still requires review and separate explicit approval before any production schema change.
- [ ] These successful CI checks do not remove the hosted-auth, full disposable Supabase migration-chain, production backup/recovery, catalog/partner, legal, and delivery acceptance blockers listed above.
- [ ] Vercel's latest reported response remains the Free-plan daily deployment cap. The successful GitHub build is not a Vercel deployment or proof that the live site has updated.

Order intake remains fail-closed by default. Do not set `WISAL_ORDER_INTAKE_ENABLED=true` until a separate official launch approval and operational readiness review. No live payment, refunds, supplier payouts, or courier dispatch are enabled.

## 14. Latest operational read-only checks — 2026-12-31

- [x] Supabase project reports `ACTIVE_HEALTHY` on PostgreSQL 17.12.
- [x] The unpaid-reservation expiry cron remains active on `*/5 * * * *`; the five latest recorded executions (14:45, 14:50, 14:55, 15:00, and 15:05 UTC) all succeeded.
- [x] The production checkout RPC remains executable only by `service_role`; `anon` and `authenticated` have no EXECUTE privilege.
- [x] The PR #120 wrapper migration is not applied: only `wisal_create_order_atomic` exists; the renamed implementation function is absent.
- [x] Current catalog snapshot: 3 products total, 0 active; 2 approved suppliers, 0 approved restaurants, 0 approved grocery partners.
- [x] Production order and payment-intent tables remain empty (previous read-only audit); no real checkout or payment activity has been enabled.
- [ ] Leaked-password protection remains disabled in Supabase Auth settings and needs an owner-side dashboard change if the plan/settings permit it. Do not weaken password policy as a workaround.
- [ ] The customer account PR #118 remains unmerged. Its automated CI passed on its current head, but the branch is two commits behind `main`, and live signup, confirmation, login, and recovery are still not accepted. Rebase/synchronize and repeat CI before considering merge; do not represent the flow as live-verified.
