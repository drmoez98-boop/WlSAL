# WISAL Order Updates and Customer Communication

## Purpose

Reduce manual customer-service messages while keeping customers informed about orders through WISAL. The customer-facing relationship remains with WISAL; supplier and source-store identities, supplier costs, and internal operational notes must never be exposed.

## Approved communication boundary

WISAL may send an automatic, transactional update only when it is needed to fulfil the order:

1. Order received / payment confirmed, where the relevant checkout flow is enabled.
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
