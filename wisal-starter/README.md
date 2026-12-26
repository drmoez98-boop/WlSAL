# WISAL — marketplace starter

Responsive Next.js storefront and supplier/admin portal for WISAL.

## Current implementation status

This branch is a marketplace foundation, **not yet a production-ready checkout**.

Implemented in the application:
- Arabic and English customer storefront.
- Supplier registration, sign-in, password recovery, and supplier dashboard.
- Admin sign-in, supplier review, product presentation, and pricing controls.
- Separation of internal supplier sourcing data from the public WISAL catalog.
- Public product listing through the curated `wisal_storefront_products` view.

Not yet implemented:
- Customer cart, order creation, order tracking, refunds, or a live payment provider.
- Automated supplier settlement and shipping integrations.
- Production readiness tests against the live Supabase project.

The Chinese language is intentionally excluded from the customer shopping language selector. Chinese localization belongs to WISAL's supplier-facing introduction and Chinese supplier onboarding experience; that dedicated experience still needs to be completed.

## Important business model

WISAL agrees an internal supply price with each supplier. WISAL independently determines the final customer-facing resale price. The internal price difference/margin is not displayed as a separate line item to suppliers or customers. Do not implement a supplier percentage commission unless the business explicitly changes this model.

Customer-facing product data must not reveal supplier names, supplier IDs, supplier contact details, supplier-submitted source image URLs, supply prices, internal costs, or WISAL margin.

## Requirements and local development

- Node.js 18.17 or newer
- npm

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Supabase environment

Set the existing project's URL and the **anon/public key** in `.env.local` and in the hosting environment:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

Never put the `service_role` key in browser code or any `NEXT_PUBLIC_` variable.

## Supabase setup — read before running SQL

The SQL files change database permissions and product visibility. Do not run them blindly on a live database.

0. Run `supabase/preflight-private-pricing.sql` first. It is read-only and reports the live product columns, legacy price problems, supplier/profile counts, admin-account status, current RLS policies, grants, and any existing order tables. Save or share its results before applying the setup scripts.
1. Confirm that the intended WISAL admin account exists and that `wisalmarketplace@gmail.com` is the correct administration email.
2. Take a database backup/export and inspect existing `products` rows, especially the `price` column. The migration requires every existing product to have a positive supply price.
3. Confirm that `wisalmarketplace@gmail.com` already has `profiles.role = 'admin'` before running `supabase/admin-dashboard.sql`. This script does **not** promote accounts or change roles; it only adds admin-only supplier review policies. If the role is not already `admin`, stop and resolve that separately through a trusted administrator process.
4. Review `supabase/migrations/20261225070000_wisal_private_supplier_pricing.sql` before running it. It:
   - Adds internal supply-price, cost, margin, and WISAL storefront fields.
   - Copies each existing `products.price` into `supplier_supply_price` where needed.
   - Pauses only products whose `customer_price` is still `NULL`; products that already have an approved customer price are preserved. The migration does not clear existing customer prices. Review every legacy row before applying it, because any already-priced active product remains eligible for the public catalog.
   - Removes existing product-table policies and replaces them with supplier/admin-only reads, approved-supplier draft inserts, and admin-only pricing/publishing RPC functions.
   - Creates the public `wisal_storefront_products` view with only WISAL-approved customer-facing fields.
5. Only after reviewing the impact and confirming the backup, run the migration in Supabase SQL Editor.
6. Test admin login, supplier approval, supplier product submission, admin pricing, and public catalog visibility using separate test accounts before enabling any real customer checkout.

If the migration stops because a legacy product has a missing or non-positive price, do not bypass the check or invent a price. Inspect and correct the affected records deliberately, then retry.

## Launch blockers

Before accepting real orders, WISAL still needs a defined and tested customer checkout, prepaid payment provider, order records and state transitions, cancellation/refund handling, supplier fulfilment workflow, shipping rules, and operational/legal review for the markets served. Do not claim that payments or purchases are active until those systems have been integrated and tested.
