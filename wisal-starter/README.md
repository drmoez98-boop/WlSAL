# WISAL — starter website

This is a responsive Next.js starter for the WISAL Arabic marketplace.

## Important status
- This is a **starter interface**, not yet a production-ready marketplace.
- Real checkout, payment processing, refunds, supplier settlements, and commission accounting are not active.
- Product/category cards use the existing Supabase schema and access policies.
- Database changes are not applied by deploying this project; SQL migrations must be reviewed and run separately in Supabase.

## Financial implementation rules
- No commission rate is currently approved. Do not assume or apply the legacy 10% database default or the previously discussed 3% launch rate.
- Commission must be calculated only from the product value, excluding shipping and taxes, after an authorized rate is explicitly configured.
- Keep order status separate from payment status.
- Customer orders must be prepaid; cash on delivery is not part of the current operating model.
- Do not represent unpaid orders as revenue or supplier funds as paid before a verified settlement.
- Payment custody/escrow services under WISAL SAFE require an appropriately licensed partner or authorization; they are not implemented by this starter.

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

## Implementation sequence
1. Confirm existing table constraints, triggers, and row-level security policies.
2. Prepare a backward-compatible financial schema migration without changing existing financial records or inventing a commission rate.
3. Add admin-only financial visibility and audit-safe workflows.
4. Implement secure order creation and payment-provider integration on the server side.
5. Add refunds and supplier settlement records with strict authorization.
6. Enable real transactions only after payment, refund, and settlement flows are tested end to end.
