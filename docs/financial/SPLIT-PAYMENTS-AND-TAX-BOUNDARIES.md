# WISAL — Split Payments, Supplier Settlement, and Tax Boundaries

Status: implementation specification only. This document does not activate payments, create legal obligations, or apply database changes.

## 1. Customer experience

- The customer places and prepays one order through WISAL.
- WISAL is the customer-facing brand for the storefront, order status, delivery updates, and support.
- Supplier names, supplier account IDs, supplier contact details, source-store identity, supplier cost, and WISAL margin are private operational data. They must not appear in public catalog responses, customer order pages, receipts unless legally required, or customer-facing product metadata.
- Suppliers do not need to print the WISAL logo on the product or product packaging. Prefer neutral packaging without supplier promotional inserts or source pricing.
- Never remove or falsify mandatory origin, manufacturer, importer, safety, customs, or regulatory information.

## 2. One payment, two allocations

Required commercial flow:

1. Customer submits one order and pays the full customer price once.
2. The payment provider confirms successful authorization/capture through a verified server-side webhook.
3. The provider allocates the supplier amount to the supplier's eligible connected balance/account and WISAL's margin to WISAL's platform balance/account as part of the same payment operation, where the provider contract and product support this.
4. WISAL records the provider's payment ID, split/transfer IDs, exact amounts, currency, fee, status, and reconciliation references.
5. Only after verified payment success does WISAL create/release the supplier purchase or fulfilment instruction.

Illustrative example only: customer pays SAR 70; supplier allocation SAR 50; WISAL gross margin SAR 20. Payment fees, shipping, taxes, discounts, and refunds must be separately represented and must not be silently included in either party's amount.

The provider must distinguish:
- immediate allocation/credit to each beneficiary's provider balance or connected account; and
- payout/withdrawal from that balance to the beneficiary's external bank account.

Do not promise same-second bank settlement unless the provider confirms it in the signed commercial agreement and for the specific beneficiary/country/payment method. WISAL's acceptance criterion is immediate split allocation at successful payment; bank payout timing must be displayed and documented separately.

## 3. Supplier eligibility and external source stores

- Direct split settlement is available only where the payment provider permits the supplier to be onboarded as an eligible beneficiary and the supplier passes required KYC/KYB and country restrictions.
- A global retail website or external seller without an eligible connected account cannot be assumed to receive a direct split. Such sources require a separately approved procurement/settlement route; do not route money to an unrelated party or bypass provider controls.
- Before a supplier can be used for split payments, store provider beneficiary ID, legal entity/country, onboarding state, supported currencies, settlement schedule, and agreement version in private admin-only data.
- Never send a supplier purchase order before payment is verified.

## 4. Accounting and reporting

Reports must distinguish:
- Gross merchandise/order value (GMV): total customer order value.
- Supplier payable/allocation: amount contractually due to supplier.
- WISAL gross margin: customer price less agreed supplier cost and other explicitly modeled costs, before WISAL expenses and taxes.
- WISAL revenue: recognized according to the legally approved principal/agent accounting model, not automatically equated with GMV or payment volume.
- Payment-provider fees, shipping, customs, other costs, discounts, refunds, chargebacks, and taxes as separate ledger entries.

Supplier allocations must never be presented as WISAL revenue merely because the transaction passed through WISAL's checkout. Reconciliation must match every customer payment to both split legs and provider statements.

## 5. Tax, seller-of-record, and invoicing gate

The brand presented to the customer does not by itself determine the legal seller or VAT treatment. Before live checkout, WISAL must select and document one approved contractual model for each market and channel:
- WISAL acts as principal/reseller; or
- WISAL acts as an agent/marketplace intermediary and the supplier is the legal seller.

The selected model determines customer invoice issuer, supplier invoice requirements, VAT collection/remittance, platform-fee invoicing, consumer disclosures, and accounting recognition. Do not hard-code that all product VAT is always the supplier's responsibility. Apply the current law, including any electronic-marketplace deemed-supplier rules, and obtain Saudi tax/legal review for Saudi operations and local review for other markets.

Where the supplier is legally the seller and responsible for product VAT, the supplier's product invoice/tax obligation is separate from WISAL's invoice and VAT treatment for its service/commission. Where the law assigns collection or remittance to WISAL, implement that legal obligation even if the supplier bears the underlying commercial cost under contract.

Customer-facing presentation may keep supplier sourcing confidential, but mandatory seller, invoice, consumer, customs, origin, and tax disclosures must not be hidden or misstated.

## 6. Refunds, failures, and reversals

- Refunds and chargebacks must be tied to the original payment and split allocations.
- If supplier fulfilment fails, WISAL must have a tested path to refund the customer and reverse/collect the supplier allocation under the provider's rules.
- Define whether the provider supports split reversal, partial refund, negative balances, reserve/hold, and supplier recovery before launch.
- Never assume the supplier amount can be clawed back after payout.
- Customer support and statutory consumer rights must remain available.

## 7. Security and implementation constraints

- Payment creation, split calculations, provider secrets, webhook verification, supplier purchase-order release, and refund operations must run server-side only.
- Never expose provider secret keys or Supabase service-role credentials in browser code or NEXT_PUBLIC variables.
- Client-submitted amounts are untrusted. Recalculate supplier amount, WISAL margin, fees, shipping, and tax server-side from approved database records.
- Use idempotency keys and unique provider event IDs to prevent duplicate captures, split transfers, purchase orders, and refunds.
- Use a payment state machine; never treat a browser redirect as proof of payment.
- Public storefront views must exclude supplier identity, sourcing price, costs, internal margin, and source-store URLs.

## 8. Provider acceptance checklist

Obtain written answers and contract confirmation for:
1. One customer charge with two simultaneous split allocations.
2. Supplier onboarding/KYC and eligibility for Saudi and non-Saudi suppliers.
3. Whether split allocations are credited instantly to connected provider balances.
4. Actual bank payout timing and fees for each country/currency.
5. Refund, partial refund, chargeback, reversal, reserve, and negative-balance behavior.
6. Support for external/global suppliers versus only onboarded connected suppliers.
7. Required invoice issuer and tax reporting data.
8. API, webhook signatures, idempotency, sandbox, and production approval.
9. Merchant-of-record/agent structure accepted by the provider.
10. All setup, transaction, FX, payout, refund, and cross-border fees.

## 9. Current implementation status

This is a specification, not a live integration. No payment provider is selected or connected by this document. No real payment, supplier transfer, bank payout, tax setting, database migration, or production deployment is enabled by this change.

Implementation sequence:
1. Approve the legal seller/agent and tax model per market.
2. Select and contract a provider that supports the required split and supplier countries.
3. Design additive order, payment, split-allocation, ledger, supplier-beneficiary, refund, and reconciliation schema.
4. Implement server-side sandbox checkout and verified webhooks.
5. Test success, duplicate webhook, failed supplier onboarding, partial/full refunds, chargebacks, failed fulfilment, and reconciliation.
6. Obtain operational, tax, legal, and provider production approvals before activation.
