# WISAL validation: security, notifications, and deployment

## Scope and safety
This branch adds a customer-safe in-app notification outbox and contract tests. The order-lifecycle and notification SQL migrations have now been applied to the linked WISAL database after a rollback-only SQL dry run. The database still has zero orders and zero payment intents. No external messages, payment collection, or courier dispatch are enabled.

## Automated checks
Run from `wisal-starter`:
```bash
npm ci
npm run lint
npm test
npm run delivery:test
npm run build
```
The notification contract tests are static migration checks. They do not replace database integration tests.

## Required disposable-database acceptance (not yet executed)
Use a disposable PostgreSQL/Supabase test project with the exact migration chain applied in order. Create separate customer A, customer B, supplier A, supplier B, and admin identities, plus approved suppliers and active products.

1. Customer A can read only A's orders and notification rows; customer B cannot read A's rows.
2. Supplier A can see only its own paid order lines and cannot read customer address, phone, order total, or notification outbox.
3. Admin can review all orders; browser roles cannot insert/update orders, order items, order history, or outbox rows.
4. Two concurrent reservations for the final stock unit: exactly one succeeds; stock never becomes negative.
5. Retrying the same request key returns the same order and does not reserve stock twice.
6. Expiring an unpaid reservation restores stock exactly once; paid orders are never expired or released.
7. Replaying the same order status/fulfilment transition does not create duplicate notifications.
8. No confirmation or preparation messages are sent. Only the order-level shipped/delivered transitions create in-app delivery-progress updates.
9. Customer-facing messages contain no supplier identity, sourcing data, supplier prices, margin, or internal notes.

## Notification behavior
The outbox is an in-app feed only. It does not send email/SMS/WhatsApp. To respect WISAL's limited-contact policy, it records only delivery-progress and delivery-completion updates; it does not send order-confirmation or preparation messages. The customer account can read only the six explicitly granted display columns for rows matching its authenticated user ID. Service-side triggers write fixed Arabic messages and unique idempotency keys.

## Vercel / live-flow acceptance
Vercel's last reported blocker was the Free-plan daily deployment cap (`api-deployments-free-per-day`). Do not retry deployments until the quota resets; do not upgrade the plan automatically. Once Preview is available, validate:
- customer signup, email confirmation, login, logout, password recovery;
- customer order history and notification feed;
- supplier isolation and paid-only fulfilment controls;
- admin order review and guarded transitions;
- responsive layout and server logs, with no secrets in browser bundles.

A successful build is not proof that Supabase migrations, authentication callbacks, or real user flows work in the hosted environment.
