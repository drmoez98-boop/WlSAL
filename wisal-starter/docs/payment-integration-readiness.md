# WISAL payment integration readiness

## Current implementation boundary

WISAL is **not accepting or collecting real payments**. The financial foundation in
`20261225090000_financial_foundation.sql` records payment, refund, and supplier
settlement metadata, but it does not create provider payment sessions, verify
provider webhooks, refund money, or transfer money to suppliers.

Do not enable checkout or describe an order as paid based on a browser redirect,
query parameter, or client-side Supabase write.

## Decisions already fixed

- Customer checkout is prepaid only. Cash on delivery is not supported.
- The customer-facing brand is WISAL. Supplier identities, source links, supply
  prices, internal costs, and WISAL margin remain private.
- Supplier-submitted products are drafts until an administrator approves the
  customer-facing presentation and price.
- No commission percentage is assumed. WISAL's current commercial model uses
  an internally agreed supplier supply price and a WISAL-set customer price.
- Refunds and supplier settlements are separate financial workflows.
- No funds custody, escrow, split settlement, or supplier payout should be
  implemented unless the selected licensed provider and applicable legal
  structure explicitly support it.

## Required production architecture

1. **Server-created order**
   - Authenticate the customer on the server.
   - Accept product IDs and quantities only; never trust client-supplied prices,
     discounts, totals, supplier IDs, or payment status.
   - Re-read active WISAL storefront products and stock from the database.
   - Derive the customer price only from the approved customer-facing price.
   - Validate stock, currency, shipping destination, shipping charges, taxes,
     and the final payable amount on the server.
   - Create the order and its items atomically. If stock reservation is needed,
     implement it transactionally with expiry and release rules.
   - Do not copy supplier supply price, internal costs, margin, supplier source
     URLs, or supplier identity into customer-visible responses.

2. **Provider payment session**
   - Create a payment session only on the server using a provider secret stored
     in server-only environment variables.
   - Use a stable idempotency key tied to the order/payment attempt.
   - Persist the provider name, provider transaction/session reference, exact
     amount, and currency in the payment record.
   - The browser receives only the provider's safe checkout URL or client token.
   - Never expose provider secrets or Supabase service-role credentials to the
     browser or any `NEXT_PUBLIC_` variable.

3. **Verified provider webhook**
   - Verify the provider signature using the raw request body and provider's
     documented signing algorithm.
   - Reject invalid signatures and replayed events.
   - Make webhook processing idempotent using a unique provider event ID.
   - Reconcile provider, transaction reference, order, amount, and currency.
   - Only a verified successful provider event may mark a payment as succeeded
     and an order as paid. A return/redirect page is informational only.
   - Record each state transition in the financial audit log.

4. **Fulfilment and supplier settlement**
   - Release fulfilment only after the server confirms payment.
   - Calculate supplier payable amounts from approved internal records, not
     browser data.
   - Keep refunds, reversals, chargebacks, and supplier settlements separately
     auditable.
   - Do not initiate split payments or payouts until provider approval, KYC,
     contractual terms, and the permitted settlement flow are confirmed.

## Required provider configuration (server only)

The provider has not yet been selected. Do not add live credentials until the
provider approves WISAL's marketplace model and the merchant entity.

The eventual integration will require provider-specific server secrets and
webhook verification settings. Use namespaced variables such as
`PAYMENT_PROVIDER`, `PAYMENT_SECRET_KEY`, and
`PAYMENT_WEBHOOK_SECRET` only after the provider's official integration guide
confirms the exact configuration. These must never use the `NEXT_PUBLIC_`
prefix.

## Go-live gates

- [ ] Provider confirms in writing that the merchant entity, country, WISAL
      marketplace model, cross-border customer payments, and supplier settlement
      model are accepted.
- [ ] Legal entity, commercial activity, bank settlement account, and authorized
      signatory pass provider KYC.
- [ ] Supabase production schema and RLS are reviewed against the live database;
      migrations are backed up, preflighted, and explicitly approved before run.
- [ ] Atomic order creation, stock reservation, idempotency, webhook signature
      verification, duplicate event handling, and amount/currency reconciliation
      pass automated tests.
- [ ] Successful payment, failed payment, abandoned checkout, duplicate webhook,
      refund, partial refund, chargeback, and supplier settlement scenarios pass
      sandbox tests.
- [ ] Customer pages, terms, privacy, refund policy, shipping policy, support
      contact, and merchant identity satisfy provider requirements.
- [ ] A controlled low-value live transaction and reconciliation are completed
      after all approvals.

Until every relevant gate is passed, checkout must remain disabled and the site
must not imply that real purchases or payments are available.
