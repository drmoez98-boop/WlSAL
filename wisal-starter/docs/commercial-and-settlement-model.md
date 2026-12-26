# WISAL commercial and settlement model

## Approved product-pricing model

WISAL negotiates and stores a private supplier supply price for each product. WISAL independently approves the customer-facing price and sells through the WISAL storefront identity. No supplier identity, supplier source price, cost breakdown, or WISAL margin is exposed in the public catalog.

The customer-facing price is currently calculated by the admin pricing workflow as:

`customer_price = supplier_supply_price + shipping_cost + customs_cost + other_costs + wisal_margin`

The commercial margin is not a fixed commission percentage. It is set per product. Shipping, customs, and other cost inputs are cost components used in the WISAL price calculation; they are not automatically payable to the supplier. The supplier payable is the agreed `supplier_supply_price` unless a separate supplier agreement explicitly changes that amount.

## Payment and settlement

- Customer checkout charges the full approved WISAL customer price once.
- A verified successful payment creates an internal pending payable for each supplier on the order, calculated from the order-time supplier supply-price snapshot and quantity.
- The order-item snapshots preserve the agreed supplier price and cost/margin components even if the product is repriced later.
- Supplier payout records are internal accounting records only. This migration does not transfer money, implement Paymob split payments, or make any supplier payout automatically available.
- Actual automatic split/payout execution remains blocked until Paymob (or another licensed payment provider) approves the Egyptian legal entity, marketplace model, supplier onboarding, cross-border recipients, settlement currencies, refunds/chargebacks, and payout timing in writing.

## Customer and supplier disclosure

The customer sees the WISAL brand, approved product presentation, and final price. The supplier receives its contractually agreed supply amount and settlement information. The supplier must be informed in the supplier agreement how the payable is calculated and when it is settled; do not conceal contractual settlement terms.

## Database deployment order

1. `20261225090000_financial_foundation.sql` (PR #15)
2. `20261226120000_checkout_and_paymob_webhooks.sql` (PR #19)
3. `20261226130000_supplier_cost_settlement_model.sql` (this PR)

The private supplier-pricing migration already applied to the user's Supabase project is a prerequisite.

**Do not apply these migrations to production until the complete dependency chain and SQL have been reviewed and the user has explicitly approved the production schema changes.**
