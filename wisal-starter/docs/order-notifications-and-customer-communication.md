# WISAL Order Updates and Customer Communication

## Purpose

Reduce manual customer-service messages while keeping customers informed about orders through WISAL. The customer-facing relationship remains with WISAL; supplier and source-store identities, supplier costs, and internal operational notes must never be exposed.

## Approved communication boundary

WISAL may send an automatic, transactional update only when it is needed to fulfil the order:

1. Payment is confirmed by a trusted server-side payment verification event; a `pending` order alone is never proof of payment and must not create a confirmation notification.
2. Order is being prepared or confirmed with the merchant.
3. Order is handed to the delivery provider / on its way.
4. Delivery completion or a material delivery-status change.
5. A customer report of damaged goods or non-delivery requires a support response.

The existing operating preference is to keep proactive human contact limited to delivery progress, damaged-goods reports, and non-delivery reports. Automated messages must not become marketing messages or unrelated conversations.

## Channel and fallback policy

- First choice: an authenticated order-status page inside the WISAL customer account.
- Second choice: transactional email or an approved SMS/WhatsApp Business provider, only after the provider, sender identity, consent/legal basis, templates, and regional rules are verified.
- Do not send duplicate messages for repeated webhook events or repeated status updates.
- If an external messaging provider is unavailable, preserve the order event and status in WISAL; do not block order processing solely because a notification failed.
- Keep a delivery/notification audit record with event type, order reference, channel, outcome, and timestamp. Do not store message secrets or expose internal supplier data.

## Event and status requirements

Use server-verified order/payment/delivery events only. Browser redirects and customer-submitted status values are not authoritative.

Each event must be idempotent. A repeated provider webhook or retry must not create duplicate customer notifications. Unknown or out-of-order delivery states must be held for operational review rather than shown as confirmed progress.

Customer-facing wording must use WISAL branding and neutral descriptions such as “تم تأكيد طلبك” and “طلبك في الطريق إليك”. It must not reveal merchant/supplier names, supplier source, procurement price, internal margin, or internal notes.

## Implemented application foundation

The current development branch includes:
- A customer-facing `/orders` page that reads only the signed-in customer's own WISAL updates.
- A homepage entry point for order tracking.
- A Supabase migration for a private, idempotent `order_notification_outbox` table.
- Column-level customer read grants for safe display fields only; provider state, idempotency keys, and operational metadata remain unavailable to customer sessions.
- A unique idempotency key to prevent duplicate event insertion when trusted server code retries the same event.

The outbox migration is a reviewed deployment artifact, not yet applied to the live Supabase project. No event producer, payment webhook, delivery webhook, messaging provider, or customer checkout is activated by these changes. The timeline will remain empty until a trusted server-side order lifecycle writes verified events.

## Secure order lifecycle foundation added to the development branch

The verified existing schema has `orders(customer_id, status, total_amount, created_at)` and `order_items(order_id, product_id, supplier_id, quantity, unit_price)`. A second migration now:
- Enables RLS on both tables and gives browser sessions read access only to rows they are entitled to see.
- Allows customers to read only their own orders and order lines.
- Allows approved suppliers to read only their own order lines, without exposing the customer's profile or contact details.
- Allows WISAL administrators to review all order records.
- Administrator access in this branch is checked against `public.profiles.role = 'admin'`, matching the existing WISAL admin functions. This is safe only while authenticated users remain unable to update the `role` column; the live database check confirms there is no table-level UPDATE grant and no column-level UPDATE grant on `profiles.role`. Keep this restriction covered by regression tests.
- Keeps order creation, order-line writes, and status changes out of browser access; trusted server-side code remains the writer.
- Emits customer-safe in-app updates only for approved lifecycle transitions; `pending` orders create no customer notification. A `confirmed` transition must occur only after trusted server-side verification of prepaid payment.
- Uses a unique order/status idempotency key so retries do not create duplicate feed entries. The order-to-outbox foreign key uses `ON DELETE RESTRICT` so deleting an order cannot silently erase its notification audit trail.
- Never places supplier names, procurement prices, margins, or internal notes in customer messages.

A customer account sign-in/registration page was also added and linked from the storefront. Any customer-supplied signup metadata is untrusted input and must never grant admin or supplier privileges; the existing database profile trigger remains responsible for profile creation.

## Remaining activation gates

Both SQL migrations are committed to this branch but have **not** been applied to the live Supabase project. Before enabling order writes:
- Apply and test both migrations in a non-production Supabase project first.
- Verify that the production `handle_new_user` trigger maps `customer` metadata safely to the customer profile role.
- Implement an authenticated server-side order creation endpoint with product/stock/price revalidation and atomic order + line insertion.
- Implement a trusted status transition endpoint with an explicit transition graph and audit trail; permit `confirmed` only after verified prepaid payment, and never accept browser- or supplier-submitted status changes.
- Verify the Vercel server-side secret configuration before adding service-role access; never expose that key to the browser.
- Keep payment and outbound SMS/WhatsApp/email providers disabled until commercial, legal, consent, and end-to-end tests pass.

## Public storefront permission fix

A third migration adds explicit `anon` and `authenticated` SELECT grants limited to customer-facing product columns and public category fields, plus RLS policies allowing only active products and active categories. It deliberately does not grant public access to `supplier_id` or unpublished catalogue rows. This addresses the storefront's observed PostgREST permission-denied error once the migration is applied.

## Launch gates

This document does not enable live checkout, send messages, connect a messaging provider, create credentials, or change production data.

Before implementation or activation:
- Confirm the live order and delivery status schema and its RLS policies.
- Confirm the approved transactional channels and the required customer consent/legal basis in each launch market.
- Select and configure a provider with verified sender identity and delivery receipts.
- Implement signed server-side event ingestion, idempotency, retry/backoff, and an auditable notification outbox.
- Test customer ownership checks, duplicate webhook handling, provider failure, opt-out/consent handling, Arabic/English templates, and privacy boundaries.
- Keep marketing messages disabled by default.

## Success measures

Track notification delivery success, duplicate-send rate, customer order-status page usage, “where is my order?” contacts per 100 orders, damaged-item and non-delivery resolution time, and notification cost per completed order.
