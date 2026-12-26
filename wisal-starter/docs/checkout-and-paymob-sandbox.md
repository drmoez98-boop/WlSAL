# WISAL checkout and Paymob sandbox

This branch adds server-side checkout and webhook persistence, but remains **Sandbox-only until credentials and merchant approval are supplied**.

## Database prerequisites (in order)
1. Confirm the private supplier-pricing migration is already applied.
2. Review and apply `20261225090000_financial_foundation.sql` (creates payment/refund/payout tables and read-only RLS policies).
3. Review and apply `20261226120000_checkout_and_paymob_webhooks.sql` (transactional order creation, stock reservation/release, idempotency, and service-role-only webhook RPCs).

Do not apply migrations from a phone without reading the full SQL. The new migration assumes the financial foundation tables and columns exist.

## Vercel server environment
Set these as server-only variables (never prefix secrets with NEXT_PUBLIC):
- `SUPABASE_SERVICE_ROLE_KEY` — project service-role secret, only in Vercel server environment.
- `NEXT_PUBLIC_SITE_URL` — canonical HTTPS site URL.
- `PAYMENT_MODE=sandbox`
- `PAYMENT_LIVE_ENABLED=false`
- `PAYMENT_PROVIDER=paymob`
- `PAYMOB_REGION` — exact region assigned to the merchant account (do not guess).
- `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_INTEGRATION_ID`, `PAYMOB_HMAC_SECRET` — test credentials from Paymob.

Never paste credentials into GitHub, SQL, or ChatGPT. Configure them in Vercel Environment Variables.

## API
- `POST /api/checkout`: requires an authenticated customer Bearer token, product IDs/quantities, billing name and phone, and an optional UUID idempotency key in the `idempotency-key` header. The server obtains prices only from the approved public catalog and reserves stock transactionally.
- `POST /api/payments/paymob/webhook?hmac=...`: validates Paymob's signed transaction callback and calls a restricted database RPC. The verified Paymob order ID must match the ID returned by the intention API; amount and currency are checked against the stored order. Duplicate callbacks are idempotent.
- Browser redirects never mark an order as paid.

The intention response must include `intention_order_id`; the adapter stores it as the Paymob order reference used by the webhook. If Paymob's merchant account sends a different callback shape, do not weaken signature or amount checks—adapt only after testing a real Sandbox callback.

## Not enabled
No production credentials, merchant approval, real-money collection, split payouts, refunds, or automated supplier settlement are enabled. The storefront still needs a cart and checkout UI before customers can use the API end to end.
