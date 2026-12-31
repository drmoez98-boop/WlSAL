# WISAL nearby request intake

## Purpose
This is a supervised intake channel for customer requests that are not in the published catalog. It is not an instant-commerce promise.

## Flow
1. A signed-in customer submits a restaurant, grocery, or other non-regulated local-goods request.
2. WISAL operations verifies merchant availability and item details.
3. Operations obtains a delivery quote from an appropriately authorized delivery partner.
4. WISAL communicates the complete price and ETA.
5. Any later order and prepaid checkout must use a separately reviewed order/payment workflow.

## Security boundaries
- The API validates the Supabase access token and verifies the customer's profile role on the server.
- The service-role key is used only server-side; it is never exposed to the browser.
- RLS allows customers to read only their own requests and admins to read all requests.
- No browser-side insert, status update, payment, COD, automatic courier dispatch, or payout is enabled.
- Pharmacy and medicine requests are excluded.
- API errors returned to customers are generic; detailed failures remain server logs.

## Operations
This intake flow does not claim live nearby-store discovery, merchant acceptance, courier availability, or existing partner coverage. Requests require manual review and confirmation.
