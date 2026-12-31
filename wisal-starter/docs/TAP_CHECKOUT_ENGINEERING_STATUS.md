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

- No Tap sandbox credentials or merchant ID have been provided; no live or sandbox API transaction has been sent.
- Order creation and inventory reservation are not yet implemented.
- Delivery-provider quotes and applicable tax calculation are not yet integrated; checkout intentionally refuses orders whose total is not exactly the recorded item total.
- Full admin refund workflow, supplier payable calculation, double-entry reconciliation, chargeback handling, and payout reporting remain outstanding.
- Marketplace split support must remain unused until Tap approves WISAL Marketplace and each supplier completes KYC and receives a real destination ID.
- Vercel preview deployment is currently blocked by the account's daily deployment limit.

## Launch gate

No live payment, collection, refund, supplier payout, or customer order processing may be enabled until the Saudi entity and authority, bank and merchant accounts, Tap Marketplace eligibility, supplier onboarding, delivery contracts, tax/invoice rules, customer/supplier contracts, and end-to-end sandbox acceptance are verified and the owner separately approves live activation.
