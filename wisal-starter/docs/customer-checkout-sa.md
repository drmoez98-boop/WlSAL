# WISAL customer checkout — Saudi first-release scope

- The first checkout flow is Saudi-only and stores the recipient, mobile number, city, district, street address, optional unit details, postal code, and delivery note on the order.
- Customer address data is never exposed through the public product catalog. Order RLS remains customer/admin scoped; suppliers do not receive order-row address access through the supplier order-item policy.
- The checkout endpoint still requires an authenticated customer, approved customer price, a server-created order, and a verified payment callback.
- The amount currently charges the approved product prices as displayed. The checkout currently stores shipping and tax amounts as zero; therefore, launch must not proceed until the business has confirmed that delivery cost is already included in approved customer prices or has added an explicit carrier/shipping quote and tax calculation.
- This UI is a technical foundation, not a statement that Paymob has approved the merchant model or that real payments are enabled.
- Apply this migration only after PR #15, PR #19, and PR #20 have been reviewed and applied in order. It is not applied to production by this PR.
