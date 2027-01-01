# WISAL Tap checkout — current engineering state

Updated: 2026-12-31

## What is implemented

- Server-only Tap adapter for SAR sandbox charges, charge retrieval, and refunds.
- Optional Tap Marketplace destination split support. The server must provide destination IDs and per-destination minor-unit amounts; destination totals plus WISAL's retained remainder must equal the captured total.
- Authenticated sandbox checkout initiation for an existing pending order.
- Checkout recalculates the total from stored order-item price snapshots and rejects any order whose total includes delivery or tax not yet represented by a verified quote.
- Tap webhook verifies the documented `hashstring`, retrieves the charge directly from Tap, validates the order reference, idempotency key, amount, currency, merchant and sandbox mode, then calls a service-role-only atomic RPC.
- Redirect endpoint retrieves the charge and checks the signed-in customer, but never confirms payment. Only the verified webhook can confirm an order.
- Private payment intents/events/ledger tables and private checkout URL storage. Browser roles cannot read or write these records.

## Safe configuration

The checkout endpoint is closed unless all of the following are configured server-side:

- `WISAL_CHECKOUT_MODE=sandbox`
- `TAP_ENV=sandbox`
- `TAP_MERCHANT_SECRET_KEY=sk_test_...`
- `TAP_MERCHANT_ID=...`
- `WISAL_PUBLIC_URL=https://...`

Never set a live key or live mode through this sandbox implementation. The example environment leaves `WISAL_CHECKOUT_MODE` blank by default.

## Current blockers

- No Tap sandbox credentials or merchant ID have been provided; no live or sandbox API transaction has been sent. Charge/refund provider integrations are code-reviewed and contract-tested only, not end-to-end accepted against Tap.
- Server-side order creation and atomic stock reservation are implemented behind the separate global and order-intake launch gates. The corresponding concurrency/idempotency migration exists in the repository; production migration status must be checked before relying on the wrapper in production.
- Delivery-provider quotes and applicable tax calculation are not yet integrated; checkout intentionally refuses orders whose total is not exactly the recorded item total. The current order RPC therefore creates an unpaid order using item subtotal only, not a complete delivery/tax quote.
- A private balanced double-entry journal now records verified Tap sandbox captures (Tap clearing debit / customer collections awaiting allocation credit) and confirmed refunds (the reversing entry). Admin-only sandbox refund requests reserve the remaining captured balance, enforce idempotency, and wait for Tap's verified `REFUNDED` state before changing payment/order status. Supplier payable allocation, WISAL revenue allocation, delivery/tax/provider-fee journals, chargeback workflow, settlement reconciliation, and payout reporting remain outstanding.
- Marketplace split support must remain unused until Tap approves WISAL Marketplace and each supplier completes KYC and receives a real destination ID.
- Vercel preview deployment is currently blocked by the account's daily deployment limit. The most recent GitHub Actions main run passed, but that is not evidence that the Vercel production domain deployed the same commit.

## Launch gate

No live payment, collection, refund, supplier payout, or customer order processing may be enabled until the Saudi entity and authority, bank and merchant accounts, Tap Marketplace eligibility, supplier onboarding, delivery contracts, tax/invoice rules, customer/supplier contracts, and end-to-end sandbox acceptance are verified and the owner separately approves live activation.


## Verified update — 2026-12-31 (after order lifecycle merges)

- [x] Authenticated order intake route and atomic stock reservation RPC are present in main and remain closed unless both global and route-specific flags are enabled.
- [x] Unpaid order reservations have an expiry endpoint protected by `CRON_SECRET`.
- [x] Same-key concurrent order retries and last-stock contention are covered by a disposable PostgreSQL CI harness. The main run `52992883311` passed the concurrency integration job and the Next.js build job.
- [ ] Confirm the production database migration chain before treating the latest same-key idempotency wrapper as deployed. Repository migrations and production-applied migrations are separate facts.
- [ ] No provider sandbox transaction has yet been completed because Tap sandbox credentials and merchant ID are not configured.
- [ ] A full accounting journal model is still required; do not describe the current payment event entries as double-entry accounting.


## Verified finance update — 2027-01-01

- [x] PR #130 added the private chart of accounts, immutable journal headers/lines, and service-role-only balanced journal posting. Its migration version was corrected in PR #133 to avoid colliding with the existing Tap checkout URL migration.
- [x] PR #131 connected verified Tap captures to an idempotent balanced journal. Captured funds remain in a customer-collections liability account until the commercial allocation model is approved.
- [x] PR #132 added private refund reservations, row-locking against concurrent over-refunds, admin-only sandbox initiation, Tap refund retrieval, signed refund webhooks, and a reversing journal only after Tap reports `REFUNDED`. Pending/accepted/unknown provider states remain reserved and are not reported as completed refunds.
- [x] The ordered repository migration versions are unique; a regression test now checks for duplicate numeric migration prefixes.
- [x] PR #132 CI passed: ESLint, 113 automated tests, delivery tests, Next.js build, and disposable PostgreSQL concurrency integration.
- [ ] The new journal and refund migrations are repository code only. They have NOT been applied to the production Supabase database. The last production-applied migration observed during this audit remains `20261231134300`; do not treat repository migrations as deployed schema.
- [ ] No Tap sandbox API call has been completed because sandbox merchant credentials are not configured. Do not send credentials in chat; configure them only in the approved server-side secret store.
- [ ] Supplier/WISAL/delivery/tax/provider-fee allocation and settlement reconciliation are not yet implemented. The current journal intentionally holds captured funds in suspense rather than inventing split amounts.
- [ ] Delivery-provider quotes and Saudi tax/invoice rules remain unconfigured; checkout continues to fail closed when delivery/tax is not represented in the verified order total.
- [ ] Supabase Auth leaked-password protection remains disabled. Four RLS/no-policy advisories relate to service-role-only tables; SQL privilege checks confirmed anon/authenticated have no SELECT/INSERT/UPDATE/DELETE grants on those tables. The remaining warning requires the project owner's Auth configuration and plan eligibility.
- [ ] Vercel deployment remains blocked by the account's daily deployment limit; GitHub CI success does not prove the production domain deployed these commits.


## Verified update — 2027-01-01 (finance operations)

- [x] PR #135 extended the admin-only read-only finance panel to show refund requests, double-entry journals, account names, and debit/credit balance checks. It gracefully reports new accounting tables as unavailable until their migrations are deployed.
- [x] PR #136 added immutable private cost snapshots at atomic order creation: supplier supply price, shipping, customs, other costs, WISAL margin, customer price, supplier/product/order references, and quantity.
- [x] Cost snapshots are stored in a separate RLS-protected table with no anon/authenticated grants; only the service-role admin finance API reads them. Customer and supplier order responses do not select or expose these values.
- [x] Product pricing formula was verified in the admin pricing migration: customer price is the sum of supplier supply price, shipping, customs, other costs, and WISAL margin. These snapshots preserve the exact components at order time for future settlement allocation.
- [x] PR #136 CI passed: ESLint, 121 automated tests, delivery tests, Next.js build, and disposable PostgreSQL concurrency integration.
- [ ] Supplier payable, deferred WISAL margin, and operational-cost allocation journals are not yet posted automatically. The snapshots preserve the basis, but allocation and refund reversals after fulfillment still require a complete approved lifecycle.
- [ ] Delivery quotes, delivery partner settlement, VAT/tax calculation, invoice rules, provider fees, and payout reconciliation remain unimplemented or unconfigured. No rates, provider costs, or legal tax treatment are assumed.
- [ ] The new migrations remain repository-only and have not been applied to production. No production payment, refund, order, or payout operation was performed.


## Verified production database update — 2027-01-01

This section supersedes older statements above that the journal, refund, cost-snapshot, and checkout-idempotency migrations were repository-only.

- [x] Production Supabase now has the balanced double-entry journal tables, chart of accounts, immutable journal triggers, and service-role-only posting RPC.
- [x] The Tap capture processor posts a balanced capture journal to Tap clearing / customer collections awaiting allocation. No supplier, WISAL, delivery, tax, or provider-fee allocation is guessed or automatically paid.
- [x] Production has the sandbox refund reservation and verified provider-state workflow, plus a refund state guard that prevents immutable request fields and completed refund outcomes from being rewritten.
- [x] Production has private immutable order-item cost snapshots and a cost-aware atomic order creator wrapped with same-key retry idempotency.
- [x] Production has monotonic Tap charge-event handling; stale charge events cannot downgrade captured, partially refunded, refunded, or disputed states.
- [x] Read-after-write checks confirmed all internal payment/refund/journal/cost tables have RLS enabled, no table privileges for anon/authenticated, and service-role-only access. The new sensitive RPC entry points are not executable by browser roles.
- [x] PR #166 and main push CI run #544 passed. The PR's disposable PostgreSQL tests include capture journaling, partial/full refunds, refund-overrun protection, immutable journals, and the new refund monotonicity guard.

### Still not enabled or externally accepted

- [ ] No Tap sandbox API transaction has been performed; Tap sandbox merchant credentials and merchant ID have not been supplied. Provider calls remain unverified end-to-end against Tap.
- [ ] The Next.js checkout/refund/webhook routes are sandbox-only. They require explicit sandbox environment flags and test credentials; actual Vercel environment values have not been inspected. The repository example leaves checkout mode and credentials blank.
- [ ] No live Tap mode or live merchant credential path is implemented. No real collection, refund, supplier payout, split settlement, or courier dispatch is active.
- [ ] The journal intentionally holds captured funds in an unallocated customer-funds liability. Supplier/WISAL/delivery/tax/provider-fee allocation, settlement reconciliation, chargeback handling, and payout reporting still require approved commercial and accounting rules.
- [ ] Delivery quotes, delivery-partner integration/contracts, Saudi tax/VAT calculation and invoice rules remain unconfigured. Checkout rejects an order whose total is not backed by verified item, delivery, and tax amounts.
- [ ] Customer order intake remains closed unless both `WISAL_LAUNCH_APPROVED=true` and `WISAL_ORDER_INTAKE_ENABLED=true`; local service requests have their own second flag. Do not enable either before legal and operational sign-off.
- [ ] The complete clean-room migration-chain rehearsal and hosted auth/role acceptance remain outstanding.
