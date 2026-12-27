# WISAL — marketplace starter

Responsive Next.js interface for WISAL, the planned Arabic multi-activity marketplace and service network.

## Current implementation status

This repository is an evolving starter, not yet a production marketplace.
- The storefront reads active categories and active products from the existing Supabase project.
- Supplier registration/sign-in and a supplier dashboard exist in the application code; supplier product submissions are saved as unpublished drafts.
- An admin dashboard exists for supplier and product review.
- Customer account sign-in/registration and a WISAL order-update timeline are present in the development branch.
- SQL migrations define least-privilege order/order-item reads and idempotent customer status updates; they still require non-production validation before live application.
- Live customer checkout, payment collection/refunds, delivery-provider integrations, and automated customer messaging are **not active**.
- Do not represent a supplier application, product draft, or preview deployment as a completed live transaction.
- Review the existing database schema and RLS policies before adding migrations or changing production data.

## Agreed business rules

- WISAL is the customer-facing commercial relationship. Do not expose supplier/store identities, supplier procurement prices, internal margins, or internal notes to customers.
- The initial launch commission is **3% of the product value only**, excluding shipping and taxes. This is an approved business direction, not yet an active calculation in the application.
- Suppliers require WISAL approval before they can add products. Product publishing remains controlled by WISAL administration.
- Customer contact is intentionally limited. Proactive human contact is reserved for delivery progress, damaged-item reports, and non-delivery reports, while required support and legal channels remain available.
- Automated transactional updates must not become marketing messages. See `docs/order-notifications-and-customer-communication.md`.

## Development requirements

- Node.js 18.17 or newer
- npm

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Then open http://localhost:3000.

## Supabase environment

Add the existing project's URL and the **anon/public key** to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

Never put the `service_role` key in browser code or a `NEXT_PUBLIC_` variable.

## Delivery roadmap

1. Verify production and preview deployments, environment configuration, and the admin/supplier access boundaries.
2. Finish supplier onboarding, approval, draft-product review, and publishing with least-privilege RLS.
3. Validate the new customer-account and order-access migrations in a non-production Supabase project; then implement secure server-side order creation and audited status transitions before enabling checkout.
4. Add server-side commission calculation using the approved 3% product-value basis; keep rates and exceptions admin-controlled.
5. Build a WISAL-branded order-status timeline and notification outbox with idempotent server-verified events.
6. Integrate licensed delivery partners and merchant order intake through documented, authenticated interfaces.
7. Add restaurant, cafe, grocery, and other licensed verticals as separate service types without displacing the multi-supplier marketplace.
8. Activate payment and messaging providers only after commercial terms, compliance, consent, credentials, and end-to-end tests are approved.

## Safety and release gates

- Never expose service-role secrets to the browser.
- Never trust browser-submitted payment or delivery status as authoritative.
- Never send duplicate transactional messages for webhook retries.
- Keep checkout, payment collection, live messaging, and production database changes disabled until their release gates are satisfied.
- Test Arabic and English customer journeys, mobile responsiveness, authorization, RLS, failure handling, and privacy boundaries before launch.
