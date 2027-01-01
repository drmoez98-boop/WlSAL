# WISAL readiness refresh — after PR #171 (2027-01-01)

## Verified repository and CI state

- PR #170 (order-read isolation contracts) and PR #171 (private order-cost snapshot foreign-key indexes) are merged to `main`.
- PR #171 merge commit: `518ca00ea219d83c88a2024923d96dfd181ca73012129dc71546563701842d52`.
- Main push workflow run #560 (`53082719564`) completed successfully.
- The run's `build` job passed migration-version uniqueness validation, dependency installation, ESLint, automated regression tests, delivery core tests, and the Next.js production build.
- The run's `concurrency-integration` job passed disposable PostgreSQL multi-session checkout and backup/restore tests.
- PR #170 tests cover customer-owned order visibility, supplier-owned paid orders/lines, suppression of customer address/phone/order total from supplier responses, and full admin visibility.
- PR #171 added indexes for the order, product, and supplier foreign keys on `wisal_order_item_cost_snapshots`; production read-after-write verification confirmed all four FK columns are indexed (the fourth is `order_item_id`, the primary key).

## Current production observations

- Supabase migration ledger currently includes `index_order_cost_snapshot_foreign_keys` at version `20270101033243`; the prior production migrations described in the operator record remain present.
- Read-only production checks reported zero rows in order, payment, refund, journal, and private order-cost snapshot tables at the time of that check.
- Read-only ACL checks confirmed anonymous users cannot select orders; authenticated users cannot insert/update orders; and anon/authenticated cannot select payment intents.
- Current Supabase issue scan reports one warning: leaked-password protection is disabled. Security, performance, and health check categories completed. Enablement is an Auth dashboard/plan action, not a SQL migration.

## Deployment and security gates still open

- GitHub CI passing does not prove Vercel Preview or Production deployment. The previous Vercel free-tier daily deployment cap remains the last known blocker; re-check the actual deployment status before claiming the latest main commit is hosted.
- Do not apply `20270101090000_restrict_authenticated_raw_product_columns.sql` until the deployed supplier dashboard is verified to use the authenticated server API. Production still has authenticated raw product-column grants according to the last check; the revocation is intentionally deployment-gated to avoid breaking the currently hosted dashboard.
- Verify hosted signup/login/password recovery and customer/supplier/admin route isolation.
- Verify actual Vercel values for `WISAL_LAUNCH_APPROVED`, `WISAL_ORDER_INTAKE_ENABLED`, and `WISAL_LOCAL_REQUEST_INTAKE_ENABLED`; confirm `SUPABASE_SERVICE_ROLE_KEY` is server-only. These values were not inspectable through the available GitHub/Supabase connections.
- A full ordered migration-chain rehearsal against a faithful disposable Supabase-compatible baseline remains outstanding. The current CI integration job is a focused fixture and selected-migration test, not a clean replay of every repository migration. Never replay the repository migration directory blindly against production.

## Release boundary

Real order intake, payment collection, refunds, supplier payouts, and courier dispatch remain disabled pending hosted acceptance, legal/commercial readiness, and explicit launch approval. No production migration, Vercel setting, or financial gate was changed by this documentation refresh.
