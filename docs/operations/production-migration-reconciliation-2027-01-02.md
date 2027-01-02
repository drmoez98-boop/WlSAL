# WISAL production migration reconciliation — 2027-01-02

## Scope and safety

Read-only comparison of the Supabase production migration registry with branch `feature/remove-standalone-grocery` at head `c5377bf0d7950474c03290a442cc7c2460e26a452e231a62b2eb41da541d43a8`.

**No production migration was applied, renamed, deleted, or marked as applied.** Filename matches are candidates only, not proof of equivalent SQL. Do not apply migrations based on file counts or names alone.

## Observed comparison

- Production registry: 50 records.
- Branch migration directory: 59 SQL files.
- 47 candidate filename matches after normalizing timestamp prefixes/suffixes and the `wisal_` prefix.
- 12 branch files without a normalized-name match:

```text
20261227000000_wisal_core_schema_baseline.sql
20261228030000_public_storefront_and_admin_product_reads.sql
20261231104302_wisal_order_notification_outbox_20261227000100.sql
20261231104311_wisal_secure_order_lifecycle_20261227000200.sql
20261231120000_payment_ledger_sandbox_foundation.sql
20261231235900_wisal_concurrent_checkout_idempotency.sql
20270101090000_restrict_authenticated_raw_product_columns.sql
20270101110000_restrict_grocery_draft_image_access.sql
20270101120000_restrict_new_supplier_business_types.sql
20270101130000_restrict_grocery_draft_image_deletes.sql
20270101140000_require_approved_supplier_for_storefront.sql
20270101150000_restrict_draft_image_reads.sql
```

- 3 production registry names without a normalized-name match:

```text
wisal_order_notification_outbox_20261227000100 (version 20261231104302)
wisal_secure_order_lifecycle_20261227000200 (version 20261231104311)
wisal_checkout_concurrency_idempotency_guard (version 20270101022852)
```

Two registry entries may correspond to branch files whose timestamps/suffixes are arranged differently. The checkout idempotency entry also needs semantic verification against the branch SQL. These are unresolved until SQL bodies and live objects are compared.

## Required reconciliation

1. Compare candidate pairs by SQL content and resulting schema objects.
2. Inspect unmatched files against live tables, columns, policies, functions, triggers, grants, and storage policies.
3. Identify changes already present in production but absent from the registry, and changes genuinely absent from production.
4. Prepare a reviewed forward-only migration for only verified missing changes.
5. Replay and run security assertions on a disposable database, then prepare backup and rollback steps before production approval.

## Security and deployment notes

- Supabase security checks reported **Leaked Password Protection Disabled** on 2027-01-02. This is an Auth dashboard setting, not something changed by this reconciliation. Enable it before opening real customer authentication.
- The last completed Vercel preview smoke test was blocked by Vercel SSO (HTTP 302). Deployment status success is not proof that application routes passed. The follow-up workflow records this specific access block as pending/warning; it does not disable protection or claim route acceptance passed.

## Live production audit addendum — 2027-01-02

Read-only recheck against project `morcqcrhfpwrmmrrmhoa`:

- Production migration registry currently contains 50 entries and ends at `20270101054512 local_request_rate_limit`. The six launch-hardening migrations listed below are not present in the production registry.
- The current production `products` grants still allow authenticated users to SELECT selected raw columns (including legacy `name`, `description`, `image_url`, `price`, and `supplier_id`) and INSERT selected draft columns. The supplier-cost columns `supplier_supply_price`, `shipping_cost`, `customs_cost`, `other_costs`, and `wisal_margin` were not granted to anon or authenticated in the inspected column privileges. `customer_price` is granted for storefront use.
- The live supplier INSERT policy still accepts `grocery`; the live product INSERT policy also accepts approved grocery suppliers.
- Draft Storage INSERT and UPDATE policies still include grocery. Draft Storage SELECT and DELETE policies still permit a supplier owner without checking current approval/business type; admin access is also broader than the launch-scope policy proposed in the branch.
- Public published-image SELECT remains scoped to the `product-images` bucket.
- Supabase security issue check reports **Leaked Password Protection Disabled**. No Auth setting was changed.
- These are live findings, not claims that the migration registry alone proves the schema. No production DDL or data was changed.

### Branch hardening migrations awaiting review and hosted acceptance

```text
20270101090000_restrict_authenticated_raw_product_columns.sql
20270101110000_restrict_grocery_draft_image_access.sql
20270101120000_restrict_new_supplier_business_types.sql
20270101130000_restrict_grocery_draft_image_deletes.sql
20270101140000_require_approved_supplier_for_storefront.sql
20270101150000_restrict_draft_image_reads.sql
```

The PR branch replayed these migrations successfully on a clean disposable Supabase database, and its launch ACL assertions passed. This does not mean they are applied to production.

### Latest CI and deployment boundary

- PR #202 head `af24dd8fadeffe7d0de5f2766a93275953926cf835c9c20fa11d5dce03d3e8eb`: build, lint, regression tests, delivery-core tests, disposable PostgreSQL concurrency integration, clean migration replay, and launch ACL assertions all passed in run #798.
- Run #797 also completed successfully for build, concurrency integration, migration replay, and deployment access smoke checks.
- Preview protection checks confirmed that Netlify and Vercel previews remain protected. The Vercel protected-preview acceptance gate was skipped after the smoke check encountered the SSO boundary; customer/supplier/restaurant/admin interactive role acceptance is still outstanding.
- PR #202 remains Draft/Open/Unmerged. It changes application, API, database, tests, documentation, and some homepage/UI files. Keep the design work paused and do not merge until hosted role acceptance and review are complete.
- Real orders, payments, refunds, payouts, and courier dispatch remain disabled. No production migration, payment configuration, transaction, refund, payout, or dispatch was performed.
