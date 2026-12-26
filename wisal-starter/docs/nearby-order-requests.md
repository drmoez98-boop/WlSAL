# WISAL nearby request intake — first implementation

## Customer experience
- The customer can request an off-catalog restaurant meal, grocery item, or other local item.
- The request captures description, quantity, optional preferred merchant, city, district, delivery address, and phone.
- A customer must sign in. The API re-checks the Supabase access token and the customer's profile role on the server.
- The API writes through the server-only service-role client to `local_order_requests`.
- Customers can read only their own requests; administrators can read all requests. Browser-side writes and status updates are not allowed.

## Operating model
This is a supervised request-intake MVP, not a live instant-commerce marketplace:
1. WISAL operations reviews the request.
2. Operations contacts a suitable nearby merchant and confirms stock/preparation.
3. Operations obtains a delivery quote from an appropriately authorized delivery partner.
4. WISAL communicates the complete price and ETA to the customer.
5. Only after customer approval can a separately implemented prepaid order/payment flow be created.

## Explicitly not enabled
- No automatic nearby-store discovery or GPS location access.
- No merchant self-service acceptance dashboard in this slice.
- No courier API credentials, automatic dispatch, courier tracking, or live provider integration.
- No payment collection, COD, escrow, or automatic payouts.
- Pharmacy/medicines are excluded from this request type until a compliant licensed-pharmacy flow is implemented.
- No claim that WISAL currently has merchant or courier partners.

## Database
Review and apply `supabase/migrations/20261226170000_local_order_requests.sql` only after checking the live Supabase schema and RLS setup. This migration is not applied automatically.
