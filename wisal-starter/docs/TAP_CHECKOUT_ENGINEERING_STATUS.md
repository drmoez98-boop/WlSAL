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

- No Tap sandbox credentials or merchant ID have been provided; no live or sandbox API transaction has been sent. Provider integration is code-reviewed and contract-tested only, not end-to-end accepted against Tap.
- Server-side order creation and atomic stock reservation are implemented behind the separate global and order-intake launch gates. The corresponding concurrency/idempotency migration exists in the repository; production migration status must be checked before relying on the wrapper in production.
- Delivery-provider quotes and applicable tax calculation are not yet integrated; checkout intentionally refuses orders whose total is not exactly the recorded item total. The current order RPC therefore creates an unpaid order using item subtotal only, not a complete delivery/tax quote.
- The current `payment_ledger_entries` table is an event-ledger foundation, not a balanced double-entry general ledger. Capture currently records a single customer-collection credit; supplier payable allocation, WISAL margin allocation, delivery/tax/provider-fee journals, admin refund execution, chargeback workflow, reconciliation, and payout reporting remain outstanding.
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
