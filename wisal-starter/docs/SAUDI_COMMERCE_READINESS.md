# WISAL — Saudi Commerce Readiness Checklist

> Internal planning checklist, not legal advice or a declaration of compliance. WISAL must not accept real orders or money until the responsible Saudi entity and qualified advisers confirm the applicable requirements.

## 1. Business identity and platform role — BLOCKER

- [ ] Confirm the actual Saudi contracting entity and authorized signatory.
- [ ] Confirm whether WISAL acts as marketplace intermediary, agent, reseller, or another legally accurate role; align customer terms, supplier agreements, invoices, refunds, and payment settlement with that role.
- [ ] Confirm the responsible operator's commercial registration / applicable e-commerce authentication route and display the required identity details.
- [ ] Confirm that the person operating and controlling the platform is legally authorized to do so. Do not rely on nominee or paper-only ownership arrangements.

## 2. Customer-facing disclosures — BLOCKER BEFORE TRANSACTIONS

- [ ] Publish the operator's legal name, business address, and effective contact channels.
- [ ] Display commercial registration / official e-store authentication details and tax number when applicable.
- [ ] Publish clear privacy and personal-data handling notices.
- [ ] Publish complaint intake and escalation procedures.
- [ ] Publish exchange, return, cancellation, and refund policies, including any lawful exceptions.
- [ ] Before an order is concluded, disclose the product/service's essential characteristics, total payable price, all applicable fees/taxes/delivery charges, payment method, delivery/execution arrangements, and warranty information when applicable.
- [ ] Provide a transaction invoice/receipt with the legally required details.
- [ ] Ensure advertising is accurate and does not mislead customers.

## 3. Supplier and merchant controls

- [ ] Verify supplier identity, business eligibility, product authenticity, required permits, and right to sell in each target category/market.
- [ ] Execute supplier terms defining seller-of-record, fulfillment, stock accuracy, product quality, returns, complaints, recalls, taxes, and liability.
- [ ] Keep supplier source identity, supply prices, and internal margin data private from customers.
- [ ] Require WISAL approval before supplier accounts or products become publicly active.
- [ ] Record consent and maintain an auditable history of supplier approvals and product changes.

## 4. Pricing, commission, and finance

- [x] Owner-selected launch preference: 3% commission on product value only, excluding shipping and taxes. This is a confirmed business preference, not yet implemented in the admin policy, legally validated, or activated for transactions.
- [ ] Implement the 3% launch rule in the admin policy and supplier terms only after the contracting entity and applicable tax/accounting treatment are confirmed.
- [ ] Define who charges the customer, who issues the invoice, who bears payment fees, and how refunds, chargebacks, tax adjustments, and supplier payables are reconciled.
- [ ] Ensure the customer sees the complete payable amount before confirming an order.
- [ ] Do not activate checkout while delivery and tax totals are incomplete.
- [ ] Do not enable live collection, split settlement, refunds, or supplier transfers until the provider, bank, legal entity, and compliance approvals are documented and sandbox tests pass.

## 5. Privacy, security, and operations

- [ ] Test row-level security separately as anonymous visitor, customer, supplier, and administrator.
- [ ] Confirm service-role secrets remain server-side and are never exposed to browser bundles or public environment variables.
- [ ] Verify customer data access, retention, deletion, consent, and incident-response procedures against applicable Saudi privacy requirements.
- [ ] Test complaint handling, order status communications, delivery exceptions, cancellation, refunds, and customer support escalation.
- [ ] Confirm Arabic and English customer disclosures are consistent; provide Chinese supplier onboarding without changing customer-facing legal disclosures.

## 6. Release gates

- [ ] Complete a production database backup and reviewed migration plan.
- [ ] Pass CI/build, accessibility, responsive-device, and end-to-end tests.
- [ ] Verify public catalog responses reveal no supplier IDs, source URLs, supply prices, or internal costs.
- [ ] Complete legal, tax, payment-provider, delivery, and operational sign-off for the first launch market.
- [ ] Obtain explicit owner approval before any production migration or real-money activation.

## Official Saudi references

- Board of Experts at the Bureau of Experts: [E-Commerce Law](https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/360de590-0286-4fa5-a243-aa9100c31979/1).
- Ministry of Commerce: [Consumer Guide](https://mc.gov.sa/ar/guides/customerguide/Documents/MCIDoc.pdf), including the e-store display requirements.
- Ministry of Commerce: [E-store evaluation standards announcement](https://mc.gov.sa/en/mediacenter/News/Pages/09-09-25-01.aspx).

Re-check the current official text and any applicable implementing regulations with qualified Saudi counsel before launch.
