# WISAL — storefront and commerce platform

WISAL is the merchant of record in the agreed operating model: customers buy from WISAL; suppliers sell/fulfil to WISAL and ship directly to the customer's address. Supplier identity and sourcing costs are internal.

## Current implementation status
- Existing responsive storefront and Next.js administration/supplier screens are a foundation only.
- Real checkout, payment capture, supplier purchasing, shipment tracking and refunds are not yet production-ready.
- The reseller-model database migration is a reviewed draft; committing it does not apply it to Supabase.
- Do not enable real payments or promise live order fulfilment until the full order lifecycle, permissions and refund path have been tested.

## Applications
- Web storefront and admin: wisal-starter/ (Next.js).
- Mobile customer app: planned under mobile/, using React Native + Expo for Android and iOS.
- Web and mobile will use the same Supabase project and shared commerce rules. Never place a Supabase service-role key in either client.

## Business rules
1. WISAL selects products and sets the retail selling price.
2. Supplier cost, supplier identity, supplier SKU and sourcing notes are private admin data.
3. Customer pays WISAL. No supplier purchase order is sent before payment is confirmed.
4. After payment, WISAL checks availability and creates the supplier purchase order.
5. Supplier ships directly to the customer; WISAL owns customer communication and after-sales support.
6. If the supplier cannot fulfil, WISAL initiates a full customer refund.
7. Profit reporting must account for supplier cost, shipping, tax, payment fees, refunds and other costs.
8. There is no marketplace commission model in this operating model.

## Development sequence
1. Verify live Supabase schema, RLS and column-level data exposure.
2. Finalize the additive reseller schema and secure server-side order/payment operations.
3. Replace the old commission/supplier marketplace administration with WISAL-owned product sourcing, pricing and order operations.
4. Build customer checkout, payment confirmation, supplier purchase orders, shipment updates and refunds.
5. Build the Expo app against the same secure backend.
6. Test end-to-end on staging, then configure payment and publish the web, Google Play and Apple App Store releases.

## Web development
```bash
cd wisal-starter
npm install
cp .env.example .env.local
npm run dev
```
Use only the Supabase project URL and anon/public key in client configuration. Keep privileged operations server-side.