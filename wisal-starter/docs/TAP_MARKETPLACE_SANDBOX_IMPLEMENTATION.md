# WISAL — Tap Marketplace Sandbox Implementation Plan

**Status:** engineering preparation only. No payment API calls, credentials, live collection, production migration, or checkout activation are enabled.
**Target:** Saudi Arabia (SAR), Tap Payments Marketplace, conditional on Tap's written eligibility approval.

## Provider facts verified against Tap's current developer documentation

- Tap requires an eligibility discussion before Marketplace access. After acceptance it supplies separate Marketplace keys for retailer onboarding and Merchant keys for payment processing.
- Each retailer must be onboarded, pass Tap KYC, and receive a `destination_id`. Charge requests can split amounts using `destinations.destination[]`.
- Tap says Saudi onboarding data must be valid even in test mode; test lead creation is not suitable for invented CR, identity, or bank details.
- Tap's Marketplace overview says legal/operational liability and chargeback liability sit with the Marketplace account by default. WISAL must obtain written confirmation of liability, contracting, consumer disclosure, and settlement before using this model.
- Tap webhooks are server-to-server. Verify the documented Tap `hashstring` using the exact charge fields and secret; do not trust browser redirects as payment proof.
- Tap's Charge API uses Bearer secret-key authentication. Secret keys must remain server-side and must never use a `NEXT_PUBLIC_` variable.

## Required architecture before sandbox acceptance

1. **Provider adapter (server only):** typed operations for create charge, retrieve charge, refund, and provider health. Keep Tap request/response mapping out of UI components.
2. **Order snapshot:** create an immutable server-calculated SAR amount snapshot from trusted product/customer prices, approved delivery charges, and applicable tax. Never accept amount, supplier payable, margin, or destination IDs from the browser.
3. **Payment record:** persist provider, environment, order ID, amount in minor units, currency, idempotency key, provider charge ID, state, timestamps, and a redacted audit record. Add uniqueness constraints for idempotency and provider charge IDs.
4. **Checkout initiation:** require an authenticated customer, validate cart/product availability server-side, verify complete delivery/tax totals, create pending order/payment atomically, call Tap with a server secret, and return only the hosted checkout URL or safe client token.
5. **Webhook:** read raw request bytes; validate Tap's documented `hashstring` with a constant-time comparison; verify charge ID, order reference, amount, currency, merchant/environment, and allowed state transition; make event handling idempotent. A valid webhook is not sufficient if order/amount/currency do not match.
6. **Payment state machine:** pending/initiated → captured or failed/expired; separately model authorized, voided, refunded/partially-refunded, and disputed only where supported by the approved Tap flow. Never fulfil from a redirect.
7. **Marketplace split:** only use Tap-issued destination IDs for retailers that passed KYC. Compute destinations and WISAL retained amount on the server from approved per-order commercial rules; enforce that split totals exactly equal the captured amount. No percentage commission is assumed.
8. **Ledger and reconciliation:** keep gross customer collection, supplier payable, WISAL retained amount, shipping, tax, provider fees, refunds, chargebacks, and payouts as separate entries. Reconcile provider reports against internal records.
9. **Operations:** admin-only payment lookup/refund controls with audit trail and review for refunds/payout adjustments. Do not expose supplier costs or destination data to customers.
10. **Testing:** success, decline, pending/asynchronous, timeout, duplicate webhook, invalid hash, replay, amount/currency/order mismatch, unknown charge, partial/full refund, dispute, duplicate initiation, and database transaction rollback.

## Environment contract (placeholders only)

```dotenv
# Sandbox only; set in the deployment secret store after Tap issues credentials.
TAP_ENV=sandbox
TAP_MERCHANT_SECRET_KEY=
TAP_MARKETPLACE_SECRET_KEY=
TAP_MERCHANT_ID=
TAP_MARKETPLACE_ID=
TAP_WEBHOOK_SECRET=
TAP_API_BASE_URL=https://api.tap.company
```

Never commit real values. Never place secret keys in browser variables. The app must fail closed if environment is missing, if `TAP_ENV` is not explicitly `sandbox`, or if live mode is not separately gated by the production-readiness approval record.

## Hard launch gates

- Saudi commercial registration and activity are issued and verified.
- Business bank account is opened in the exact legal entity name.
- Ownership, beneficial owners, authorized signatory, and actual WISAL operator/control arrangement are accurately disclosed.
- Tap confirms in writing that this business model and marketplace liability structure are accepted.
- Tap issues sandbox Marketplace and Merchant credentials and the account-specific API contract is confirmed.
- Retailer KYC/destination onboarding and settlement model are approved.
- Legal/tax review confirms who contracts with customers, invoices, bears refunds/chargebacks, and accounts for VAT.
- Terms, privacy, delivery, cancellation/refund, complaints, and responsible-operator details are published.
- Sandbox security and reconciliation tests pass.
- Separate explicit approval is recorded before any live credentials, live mode, or customer collection.

## Official references

- Marketplace overview: https://developers.tap.company/docs/marketplace-overview
- Marketplace getting started: https://developers.tap.company/docs/marketplace-getting-started
- Charge API: https://developers.tap.company/reference/create-a-charge
- Webhook and hashstring verification: https://developers.tap.company/docs/webhook
- API authentication: https://developers.tap.company/reference/api-endpoint
