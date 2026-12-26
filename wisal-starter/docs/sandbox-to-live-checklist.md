# WISAL + Paymob rollout

Paymob is the selected first payment provider. The integration uses the official
Intention API and hosted Unified Checkout. Regional base URLs and credentials must
match the merchant account and integration ID.

## Required server-only variables
- PAYMENT_MODE=sandbox
- PAYMENT_LIVE_ENABLED=false
- PAYMENT_PROVIDER=paymob
- PAYMOB_REGION=KSA (or the region issued by Paymob)
- PAYMOB_SECRET_KEY (test key in Sandbox)
- PAYMOB_PUBLIC_KEY (test public key in Sandbox)
- PAYMOB_INTEGRATION_ID (test integration ID)
- PAYMOB_HMAC_SECRET (test webhook HMAC secret)

Never expose secret/HMAC keys through NEXT_PUBLIC variables or commit credentials.
The integration sends an Intention request to /v1/intention/ and constructs the
Unified Checkout URL from the returned client_secret.

## Callback requirements
The POST transaction callback HMAC is SHA-512 over the 20 documented transaction
fields in the exact order implemented in lib/payments/paymob-hmac.ts. A callback
must be HMAC-verified before any state change. Browser redirects are display-only;
Paymob documents the server-side processed callback as the authoritative event.

## Marketplace and split configuration
Paymob's Split Amount capability is account-configured by Paymob. Do not send
split_amounts until Paymob confirms marketplace eligibility, connected recipient
MIDs, currencies, and settlement flow in writing. WISAL's internal supplier
purchase prices and margin must never be sent to the customer checkout.

## Not yet enabled
No checkout route or webhook state mutation is enabled in this change. The existing
orders/payments schema and order-item relations must first be mapped, then a
transactional, idempotent database RPC can bind the verified event to the stored
order amount/currency and update payment status. This is intentionally kept out
of this adapter-only change to prevent unverified or duplicate callbacks from
marking an order paid.

## Sandbox acceptance tests
1. Create a test intention and open hosted checkout.
2. Complete a test success and confirm the signed POST callback arrives.
3. Test declined, pending, duplicate callback, invalid HMAC, amount/currency mismatch,
   and replay.
4. Confirm browser return cannot mark the order paid.
5. Confirm supplier identities, supply prices, costs and margins never leave
   server-side data paths.

Live activation additionally requires business/KYC and marketplace approval,
production credentials, verified settlement account, sandbox sign-off, and
explicit approval for production database changes.
