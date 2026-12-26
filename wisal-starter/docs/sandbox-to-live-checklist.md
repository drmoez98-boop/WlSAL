# WISAL payment rollout: Sandbox to live

## Current implementation boundary

The repository currently has no provider-specific payment adapter, checkout API, or authenticated webhook endpoint. The financial migration stores payment metadata but does not execute payment collection. This change adds a fail-closed provider contract and environment guard only. It does not simulate a successful payment and is not a completed Sandbox integration.

## Stage 1 — provider selection and onboarding

Obtain written confirmation that the provider supports:
- A marketplace / multi-supplier model, not only single-merchant checkout.
- Prepaid payments from Saudi Arabia and intended Arab markets.
- The actual contracting entity, authorized signatory / power of attorney, and beneficiary bank account.
- Supplier settlement and cross-border payouts, including who legally receives customer funds.
- Sandbox access, current API version, test credentials, webhook signing, currencies, refunds, fees, and production activation.

Never commit API secrets or expose them through browser-public environment variables.

## Stage 2 — provider Sandbox

After provider selection and issuance of test credentials:
1. Implement the provider-specific server-only adapter against its current official API.
2. Create orders server-side using approved storefront prices; ignore client totals.
3. Create checkout sessions with idempotency keys and persist pending attempts server-side.
4. Verify webhook signatures against the unmodified raw request body.
5. Make webhook processing idempotent by provider event and transaction IDs.
6. Mark an order paid only after a verified event whose amount, currency, and order reference match the stored pending payment.
7. Treat browser return pages as display-only; they cannot mark orders paid.
8. Test approval, decline, abandonment, duplicate webhook, invalid signature, amount/currency mismatch, timeout, refund, and retry.
9. Ensure supplier identities, source prices, costs, margins, and settlement details never reach customer-facing responses.

## Stage 3 — live activation gates

Live mode stays locked until provider marketplace/KYC approval, entity and bank acceptance, production credentials, sandbox evidence, reconciliation review, and explicit approval of production database changes are complete. Then enable live mode only in Production, never Preview. Start with an agreed low-value controlled transaction and refund, with a rollback plan.

## Environment

- PAYMENT_MODE=sandbox (safe default)
- PAYMENT_LIVE_ENABLED=false
- PAYMENT_PROVIDER= (blank until selected)
- Provider API keys and webhook secrets are server-only and named in the selected adapter documentation.

## Local configuration guard test

Run from the wisal-starter directory:

    node scripts/test-payment-env.mjs

This validates configuration safety only. It is not a real provider Sandbox transaction.
