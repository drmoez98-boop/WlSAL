# WISAL Network Platform Blueprint

**Status:** Strategy and architecture proposal; documentation only.  
**Decision:** WISAL will grow as an asset-light, multi-vertical platform coordinating customers, merchants, suppliers, and independent delivery providers. WISAL does not need to own vehicles, warehouses, or merchant inventory to operate the network.

## 1. Product direction

The target platform has five service verticals:

1. **WISAL Food** — restaurants and prepared meals.
2. **WISAL Market** — groceries and daily essentials.
3. **WISAL Pharmacy** — orders fulfilled by appropriately licensed pharmacies, subject to local rules.
4. **WISAL Shopping** — general retail products and the existing supplier marketplace.
5. **WISAL Delivery** — delivery orchestration that can serve WISAL orders first and, later, eligible merchants outside the marketplace.

The customer experience should remain one WISAL brand and account, while merchant operations, regulated workflows, fulfilment rules, and financial ledgers remain separated by vertical where required.

## 2. Asset-light operating model

WISAL owns and operates the digital coordination layer: customer ordering, merchant onboarding, provider onboarding, order orchestration, dispatch, normalized tracking, support, payment state, reconciliation, internal payables, and audit history.

Partners provide physical assets and regulated services:
- Merchants operate stores, prepare food, own stock, and fulfil orders.
- Delivery companies or qualified independent providers supply delivery capacity under valid contracts and permits.
- Licensed pharmacies remain responsible for regulated pharmacy fulfilment and professional controls.
- Payment providers process payments and settlements under an approved merchant/marketplace arrangement.

WISAL must not imply that it owns a partner fleet or that a delivery is guaranteed until a provider accepts it.

## 3. Core platform boundaries

| Domain | Responsibility | Key boundary |
|---|---|---|
| Identity and access | Customers, merchants, delivery partners, WISAL staff | Permissions are server-enforced; no self-approval or role escalation. |
| Merchant operations | Merchant profile, locations, catalog/menu, hours, availability | Supplier identity and supply costs are internal, never customer-visible. |
| Customer commerce | Cart, customer price, order, address, communication | Customer sees WISAL branding and the approved final total. |
| Fulfilment | Preparation, pickup readiness, delivery assignment, tracking, proof of delivery | Delivery provider is replaceable, not hard-coded into checkout. |
| Payments and ledger | Payment intents, verified callbacks, refunds, payables, reconciliation | Redirects are not proof of payment; no automatic payouts without approval. |
| Compliance and audit | Licensing evidence, service restrictions, audit trail | Regulated verticals stay disabled until launch-jurisdiction requirements are validated. |

Keep these domains distinct even if they initially share one Next.js application and Supabase project.

## 4. Provider-independent delivery orchestration

Do not bind WISAL to one courier's assumptions. Define an internal provider adapter and translate each provider's API/events into a canonical WISAL model.

### Adapter capabilities

- quote: obtain a delivery quote where supported.
- createDelivery: request delivery only after the order is eligible.
- cancelDelivery: cancel where provider rules permit.
- getDelivery: retrieve the latest provider state.
- verifyWebhook: authenticate provider callbacks.
- normalizeStatus: map provider-specific states to WISAL states.

The first pilot may use one contracted delivery provider plus a controlled manual dispatch fallback. The architecture must allow a second provider without rewriting checkout or order records.

### Canonical delivery lifecycle

not_requested -> quoted -> dispatch_pending -> accepted -> courier_assigned -> picked_up -> in_transit -> delivered

Exception states: rejected, cancelled, failed, needs_manual_review.

Every transition must be authenticated, timestamped, idempotent, and associated with the provider reference. Unknown provider states must be retained for investigation rather than treated as success.

### Dispatch policy

1. Filter providers by city/service area, service type, operating status, and merchant eligibility.
2. Compare available quote, estimated delivery time, and provider reliability.
3. Request one provider at a time or use a documented controlled fallback; never create duplicate live deliveries.
4. If rejected or timed out, move to the next eligible provider or manual operations.
5. Record the reason, provider response, and customer-facing estimate.

Do not build a driver marketplace, live fleet map, or automated surge pricing for the first release. Those investments come only after sufficient order density and reliable provider data.

## 5. Merchant and vertical model

A merchant can have multiple locations and service capabilities. Each location should have its own service area, hours, preparation time, and fulfilment constraints.

Suggested conceptual entities (not a migration or final schema):

- merchant_accounts and merchant_locations
- merchant_verticals / service capabilities
- merchant_catalog_items and availability
- delivery_providers and provider_service_areas
- delivery_quotes and deliveries
- order_fulfilment_groups (for orders fulfilled by more than one merchant)
- provider_events and delivery_status_history
- merchant_settlements and provider_payables
- compliance_documents and audit_events

Before creating tables, reconcile these concepts with existing suppliers, products, orders, order_items, and pending financial migrations. Avoid duplicate representations of merchants, orders, payments, or payables.

## 6. Order and financial invariants

- Customer orders remain prepaid only; cash on delivery is not part of the selected operating model.
- Do not accept a live order until the customer-facing total includes confirmed delivery charges and applicable taxes.
- A provider quote is not a charge until commercial terms and final customer disclosure are defined.
- Preserve separate line items for product/meal value, delivery fee, tax, discounts, and any platform service fee.
- Supplier/merchant costs, provider costs, WISAL margin, and internal identifiers are private.
- A verified payment event must match the stored order, amount, and currency before financial state changes.
- Repeated callbacks must not duplicate orders, payables, refunds, or delivery requests.
- Merchant and delivery-provider payables remain internal ledger entries until an approved payment partner and settlement arrangement support actual transfers.
- Refund and cancellation rules must distinguish merchant preparation, provider acceptance, pickup, and delivery stages.

## 7. Rollout plan

### Phase 0 — stabilize the existing marketplace foundation
- Review the current open PR dependency chain and merge order.
- Complete secure customer order creation, payment verification, supplier-cost snapshots, and order administration.
- Reconcile migrations with the live Supabase schema before any application.
- Keep live checkout disabled until payment-provider, tax, shipping, legal, and operational launch gates are satisfied.

### Phase 1 — prove one local delivery loop
- Select one launch city after confirming merchant and provider coverage.
- Recruit a small number of real merchants in one operationally manageable vertical.
- Contract one qualified delivery provider and document a manual fallback.
- Implement the canonical delivery record, provider adapter boundary, status history, and admin exception handling.
- Run end-to-end sandbox and operational tests before accepting real orders.

### Phase 2 — add redundancy and daily-use verticals
- Add a second delivery provider and compare acceptance, price, and reliability.
- Add grocery and restaurant workflows only after availability, preparation, substitutions, cancellations, and support are defined.
- Add pharmacy ordering only after confirming licensing, prescription, product, and delivery restrictions with competent authorities.

### Phase 3 — open the network
- Offer delivery orchestration to eligible merchants outside the WISAL marketplace.
- Add merchant subscriptions, optional promotion placements, and B2B logistics tools only after validating demand and unit economics.
- Expand city by city based on provider coverage, merchant density, on-time delivery, contribution margin, and repeat use.

## 8. Success measures

Track by city, vertical, merchant, and delivery provider:
- Orders placed, accepted, completed, cancelled, and refunded.
- Merchant acceptance and preparation time.
- Provider acceptance rate, assignment time, pickup delay, and on-time delivery.
- Delivery cost per completed order and customer delivery charge.
- Contribution margin after payment, delivery, support, refunds, and promotions.
- Repeat purchase rate and customer complaints.
- Merchant retention and provider concentration.

Growth is not success if each additional order loses money or service quality declines.

## 9. Explicit non-goals for the first release

- Buying vehicles, hiring a proprietary fleet, or opening dark stores.
- Building a full driver app or live fleet marketplace before order density justifies it.
- Launching every vertical or every Arab country simultaneously.
- Enabling cash on delivery, live payments, automatic split payouts, or pharmacy fulfilment without required approvals.
- Applying production migrations or changing the payment/order schema based only on this blueprint.

## 10. Immediate engineering sequence

1. Audit and test the existing PR chain; resolve branch, build, and schema dependencies.
2. Finish one safe prepaid marketplace order flow with accurate final total and admin visibility.
3. Design the provider adapter interface and canonical delivery state machine as an isolated module.
4. Add delivery tables/RPCs only after schema review and an approved migration plan.
5. Connect one provider in sandbox/test mode, then conduct a supervised pilot.
6. Add a second provider before scaling.

**This document records target architecture and delivery sequence only. It does not add runtime code, create database objects, merge pull requests, deploy to production, or enable payment collection.**
