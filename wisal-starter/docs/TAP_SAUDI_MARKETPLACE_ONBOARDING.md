# WISAL — Tap Payments Saudi Marketplace Onboarding Pack

**Status:** preparation document; not a merchant application, legal opinion, provider approval, or authorization to collect live funds.  
**Target market:** Kingdom of Saudi Arabia (SAR).  
**Proposed provider:** Tap Payments — Marketplace product, subject to written acceptance by Tap.  
**Contracting merchant:** the Saudi legal entity to be registered in the Saudi partner's name, with the true ownership, beneficial owners, authorized signatory, management/control arrangements and WISAL operating relationship fully disclosed.

## 1. Request to Tap

WISAL requests a Saudi Marketplace account (not only a standard single-merchant gateway account) and written confirmation of:

1. Eligibility of the Saudi entity and WISAL's actual operating model.
2. Whether WISAL may onboard restaurants, grocery merchants and marketplace suppliers as separate beneficiary businesses.
3. Whether the marketplace may accept one customer payment in SAR and allocate fixed, server-calculated amounts to eligible merchants and to the marketplace account. WISAL does not currently approve a percentage commission; supplier payable and WISAL's amount are calculated per order under the approved commercial model.
4. Required KYC/KYB documents, destination/business account requirements, supported legal forms and prohibited/restricted activities.
5. Supported Saudi payment methods (mada, Apple Pay, Visa, Mastercard and any other methods approved for this account).
6. Authorization/capture support, payment expiry, void/release, full and partial refunds, chargebacks, disputes and the exact fees/VAT.
7. Settlement schedule, reserves/rolling reserves if any, payout cut-offs, minimums, bank account requirements and reconciliation reports/API.
8. Whether a marketplace-owned beneficiary/destination account is required for WISAL's retained amount, and how this must be legally and operationally structured.
9. Whether any supplier categories or fulfilment models require additional approvals.
10. Sandbox credentials and technical support contact; production credentials only after formal approval.

## 2. Business profile to complete — no details may be guessed

| Field | Value / action |
|---|---|
| Platform / trading name | WISAL / وِصال |
| Website | https://wisal-marketplace.vercel.app |
| Country of registration | Saudi Arabia |
| Legal entity name (Arabic / English) | Pending commercial registration |
| Commercial registration number / issue date / activity | Pending |
| Legal form | Pending |
| Registered and national address | Pending |
| Authorized signatory | Saudi entity's actual authorized signatory — pending |
| Owners / shareholders / UBOs and percentages | Disclose all actual owners and control persons — pending |
| Manager / platform operator | Disclose actual arrangement and authority — pending |
| Business bank account / IBAN | Pending; account name must match legal entity |
| VAT registration / tax number | Pending applicability and registration |
| Customer support email / phone | Confirm before submission |
| Expected monthly volume / average ticket / peak ticket | Provide realistic forecast; do not invent |
| Refund / delivery / complaint policy URLs | Review and publish before application |
| Product and service categories | Restaurants and meals; grocery and daily essentials; WISAL electronic marketplace |
| Fulfilment | Merchant/supplier fulfilment and licensed third-party delivery providers, according to signed agreements |

## 3. Document collection checklist

### Saudi entity and business
- [ ] Commercial Registration (CR), complete copy and current status.
- [ ] Articles of Association / Memorandum of Association or formation document, as applicable.
- [ ] Any required sector-specific permits or activity approvals.
- [ ] National Address / registered business address evidence.
- [ ] VAT certificate and tax details, if registered or applicable.
- [ ] Ownership/shareholder register and beneficial-owner declaration.
- [ ] Evidence of authorized signatory and delegation/board resolution where required.
- [ ] Any additional documents requested by Tap after risk review.

### Individuals
- [ ] National ID (front and back) for authorized signatory.
- [ ] National ID/passport for each reportable owner/UBO as requested by Tap.
- [ ] Residential address details and supporting proof if requested.
- [ ] Contact details for authorized signatory and UBOs.

### Banking
- [ ] Saudi business bank IBAN certificate or bank statement.
- [ ] Document must show account holder name, account number and IBAN.
- [ ] Account holder name in bank records must match the legal entity name used in the CR (including English spelling).

### Live website and customer disclosures
- [ ] Website publicly accessible and accurately identifies the responsible legal operator once registered.
- [ ] Clear descriptions of products/services and prices.
- [ ] About Us and contact/support details.
- [ ] Terms and Conditions.
- [ ] Privacy Policy and personal-data handling notice.
- [ ] Delivery/fulfilment policy.
- [ ] Cancellation, returns and refunds policy.
- [ ] Checkout shows full payable price, applicable delivery charges and taxes before order confirmation.
- [ ] Checkout/payment page and customer receipt/invoice flow.
- [ ] Complaint and escalation process.

Tap's current onboarding guide also asks for business registration/licence, authorized signatory and ownership details, identity documents for signatories and qualifying owners, business bank IBAN evidence, and a live online business presence with descriptions, prices, About Us, terms, refund policy, privacy policy and checkout. Tap may request additional items depending on the entity and risk review.

## 4. WISAL payment and settlement design

- Customer pays WISAL checkout once, in SAR, in advance. Cash on delivery is not supported.
- Server creates the order and calculates the final payable amount from trusted database prices, approved shipping and applicable tax; never trust browser-supplied prices or totals.
- Payment is not marked successful from a browser redirect. Only a verified, authenticated provider event that matches order ID, amount and currency can mark it paid.
- Every provider event is signature-verified, replay-protected and idempotent.
- A payment may be split only after Tap has approved the marketplace and each destination has completed required KYC/KYB.
- WISAL's retained amount is based on the approved per-order commercial calculation, not an assumed percentage commission.
- Supplier identity, supplier source URLs, supply price, internal costs and WISAL margin remain private from customers.
- Keep gross customer collection, supplier payable, WISAL margin/revenue, provider fees, VAT, shipping, refunds, chargebacks and payouts as separate ledger/reconciliation values.
- Do not assume that funds credited to a Tap wallet are the same as bank payout; document the contractual settlement cycle.
- External-source purchases or suppliers without an eligible Tap destination must use a separately approved procurement and settlement flow; never route funds through an unrelated person's account.

## 5. Technical integration plan

1. Obtain Tap's written marketplace approval and Saudi account-specific API documentation.
2. Confirm API product/version, environment, authentication, idempotency support, webhook signature method, event types and API limits.
3. Build a provider adapter behind a server-only interface; do not expose secret keys in browser code or `NEXT_PUBLIC_*` variables.
4. Create order/payment atomically in Supabase, with server-side amount/currency snapshots and unique idempotency keys.
5. Create Tap payment session/charge server-side; return only the safe checkout URL/token to the browser.
6. Verify Tap webhook signature against the raw request; enforce event idempotency and amount/currency/order matching.
7. Implement authorized/captured/failed/cancelled/expired/refunded/partially-refunded/disputed states as supported by Tap.
8. On successful verified payment only, release fulfilment instructions.
9. Implement approved marketplace destination onboarding, split allocation and payout reconciliation after Tap's KYC approval.
10. Add automated tests for success, decline, pending, timeout, duplicate/replayed webhook, invalid signature, amount mismatch, currency mismatch, refund and dispute.
11. Complete sandbox acceptance and a written production-readiness review before production credentials or live collection.

## 6. Current repository boundary and migration plan

- Main branch does not yet contain an approved Tap production integration.
- Existing payment work in other branches/PRs is Paymob-oriented and must not be treated as Tap-ready or merged as a production integration.
- Reuse only provider-neutral requirements (server-side checkout, verified webhooks, idempotency, financial audit trail) after code review.
- Do not apply production migrations, add live credentials, enable live mode, or enable actual collection as part of this preparation document.
- Do not add any real personal identity, bank, CR or secret values to this public repository. Store submitted documents only in Tap's secure onboarding channel.

## 7. Launch blockers

- [ ] Saudi CR and activity are issued and verified.
- [ ] Actual ownership, UBO, control and operating relationship are documented accurately.
- [ ] Legal/tax adviser confirms WISAL's principal/agent/reseller role, invoicing, VAT, consumer disclosures and supplier contracts.
- [ ] Tap approves the Saudi entity and Marketplace model in writing.
- [ ] Business bank account is approved and matches the legal entity.
- [ ] Every merchant destination passes Tap KYC/KYB.
- [ ] Tap confirms split allocation, WISAL destination, payout timing, fees and refund/dispute handling.
- [ ] Customer policies and legal operator details are published and consistent.
- [ ] Sandbox tests pass and production architecture/security review is signed off.
- [ ] Explicit production activation approval is recorded before live collection.

## Official Tap references

- Saudi Marketplace product: https://www.tap.company/en-sa/products/marketplaces
- Marketplace overview: https://developers.tap.company/docs/marketplace-overview
- Marketplace onboarding and KYC: https://developers.tap.company/docs/marketplace-getting-started
- Tap merchant document checklist: https://support.tap.company/en/support/solutions/articles/153000242639-what-are-the-documents-needed-to-get-started-with-tap-payments-
- Saudi payment methods: https://www.tap.company/en-sa/products/payment-methods

**Important:** This document is an operational preparation checklist, not legal or tax advice. The named Saudi partner must not be used as a nominee or undisclosed payment conduit. The provider application and contracts must accurately disclose the legal entity, actual beneficial owners, persons controlling the business, platform operator and commercial arrangement.
