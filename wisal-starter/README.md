# WISAL — starter website

This is a fresh, responsive Next.js starter for the WISAL Arabic marketplace.

## Important status
- This is a **starter interface**, not a production marketplace.
- It does not process orders, payments, supplier approvals, or commissions.
- Product/category cards are placeholders until the exact existing Supabase column names and access policies are reviewed.
- No database tables or policies are created or changed by this project.

## Requirements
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
Do not use the `service_role` key in browser code.

## Next implementation sequence
1. Confirm the existing `products` and `categories` column names.
2. Connect the storefront to approved/active products using safe public read policies.
3. Build authentication and supplier onboarding.
4. Add secure order creation and supplier/customer access policies.
6. Add payment provider integration only after order and refund rules are defined.

WISAL does not charge suppliers a percentage commission. The supplier and WISAL agree on a supply price; WISAL independently sets the final customer-facing resale price. Internal pricing must account for applicable shipping, customs, taxes, other costs, and a WISAL margin selected by the business. Do not expose the internal margin as a separate line item to suppliers or customers. Customers see the final offer price and any legally required tax or fee disclosures. The product data model and admin workflow must keep supplier supply price separate from customer-facing sale price before real checkout is enabled.
