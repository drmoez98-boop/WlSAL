# WISAL production migration reconciliation — 2027-01-02

## Scope and safety

Read-only comparison of the Supabase production migration registry with branch `feature/remove-standalone-grocery`, current PR #202 head `208882385a3daa2c13cfedb7e7c1dd438190d4305d08755a448e777a21ca884e`.

**No production migration was applied, renamed, deleted, or marked as applied.** Filename matches are candidates only, not proof of equivalent SQL. Do not apply migrations based on file counts or names alone.

## Observed migration-registry comparison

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

## Live production security audit — 2027-01-02

Read-only recheck against project `morcqcrhfpwrmmrrmhoa`:

- Production migration registry contains 50 entries and ends at `20270101054512 local_request_rate_limit`. The six launch-hardening migrations listed below are not present in the production registry.
- The current production `products` grants still allow authenticated users to SELECT selected raw columns (including legacy `name`, `description`, `image_url`, `price`, and `supplier_id`) and INSERT selected draft columns. Supplier-cost columns `supplier_supply_price`, `shipping_cost`, `customs_cost`, `other_costs`, and `wisal_margin` were not granted to anon or authenticated in the inspected column privileges. `customer_price` is granted for storefront use.
- The live supplier INSERT policy still accepts `grocery`; the live product INSERT policy also accepts approved grocery suppliers.
- Draft Storage INSERT and UPDATE policies still include grocery. Draft Storage SELECT and DELETE policies still permit a supplier owner without checking current approval/business type; admin access is broader than the launch-scope policy proposed in the branch.
- Public published-image SELECT remains scoped to the `product-images` bucket.
- Supabase security issue check reports **Leaked Password Protection Disabled**. No Auth setting was changed.
- These are live findings, not claims that the migration registry alone proves the schema. No production DDL or data was changed.

## Branch hardening migrations awaiting hosted acceptance and production approval

```text
20270101090000_restrict_authenticated_raw_product_columns.sql
20270101110000_restrict_grocery_draft_image_access.sql
20270101120000_restrict_new_supplier_business_types.sql
20270101130000_restrict_grocery_draft_image_deletes.sql
20270101140000_require_approved_supplier_for_storefront.sql
20270101150000_restrict_draft_image_reads.sql
```

The PR branch replayed these migrations successfully on a clean disposable Supabase database, and launch ACL assertions passed. The storefront approval helpers now reside in the non-exposed `private` schema; the earlier exposed `public` SECURITY DEFINER RPCs are dropped. SQL assertions verify the public RPCs are absent and the storefront view uses the private approval predicate. This does not mean the migrations are applied to production.

## Latest CI and deployment boundary

- Current PR #202 head: `208882385a3daa2c13cfedb7e7c1dd438190d4305d08755a448e777a21ca884e`.
- GitHub Actions run #798 completed successfully: build, ESLint, preview smoke-script syntax, regression tests, delivery-core tests, Next.js build, disposable PostgreSQL concurrency/checkout/restore integration, clean Supabase migration replay, and launch ACL/RLS assertions.
- Vercel Preview deployment status is **success**. Netlify Deploy Preview status is **success** at `https://deploy-preview-202--wlsal.netlify.app`.
- Preview access-protection checks passed, confirming the protection gate is active. The authenticated Vercel route smoke test was **not completed** because the repository Actions bypass secret is not configured; the protected-preview acceptance gate is skipped, not passed. No bypass key was requested or changed.
- PR #202 remains Draft/Open/Unmerged. It includes application, API, database, tests, docs, and some homepage/UI changes. Keep separate design work paused; do not merge until hosted customer/supplier/restaurant/admin role acceptance and review are complete.
- Real orders, payments, refunds, payouts, and courier dispatch remain disabled. No production migration, payment configuration, transaction, refund, payout, or dispatch was performed.


## Commercial model and transaction-state audit — 2027-01-02

- Read-only production schema search found no current public-table columns, public/private functions, or views containing commission-related fields/logic.
- The repository retains an old 3% migration solely as immutable historical migration history; the immediately following migration drops `categories.commission_rate` and the `commissions` table. The current internal operations runbook explicitly states landed-cost-plus-WISAL-margin pricing and no percentage commission. This historical file is not current pricing policy and must not be reintroduced.
- Live row counts at audit time: `orders=0`, `order_items=0`, `local_order_requests=0`, `payment_intents=0`, `payment_events=0`, `payment_refunds=0`.
- These zero counts confirm there are no recorded live transactions in the inspected tables at audit time; they do not replace the release gates or authorize activation.


## Verification refresh — 2027-01-02 14:14 +03:00

- PR #202 head: `f02f42fc21934fe76c002485defc7f2d55247a3ba44dc6c5e8858b05b6056a4e`.
- GitHub Actions run #804 completed successfully. All five jobs passed: build, concurrency integration, clean migration replay, Preview deployment/unauthenticated smoke checks, and Netlify Preview protection verification.
- Vercel and Netlify status checks on this exact head are both `success`. These are deployment/protection results, not proof of authenticated customer, supplier, or admin workflows.
- Static review confirms the supplier product API checks verified bearer identity, owned supplier record, current approval, and launch business type on list/create/update. Supplier edits clear customer-facing pricing/storefront fields and return the product to inactive moderation. Supplier image uploads are size-limited, signature-checked, restricted to owned inactive products, and stored in the private draft bucket.
- Admin product activation now rechecks current supplier approval/business type and positive customer price. Admin image publication independently rechecks supplier eligibility and validates the draft object path and image content before publishing.
- Remaining hosted acceptance is explicit: the Vercel SSO bypass secret is not configured, so authenticated route/role tests remain skipped. The smoke job's success must not be interpreted as those role tests passing.
- Production migration registry, RLS/ACL and leaked-password findings above remain unchanged; no production database or Auth setting was modified. No orders, payments, refunds, payouts, or dispatch were enabled.


## Verification refresh — 2027-01-02 latest PR head

- PR #202 head: `f199dfac430dd8ee7f39c536166cae73fabe38ce1f9fbf13fc7b58a0175fdbe6`.
- GitHub Actions run #53290061599 completed successfully. All five jobs passed: build, concurrency integration, clean disposable Supabase migration replay with launch ACL/RLS assertions, Preview deployment/unauthenticated smoke checks, and Netlify Preview protection verification.
- Vercel and Netlify commit status checks on this exact head are both `success`. The Netlify preview URL is `https://deploy-preview-202--wlsal.netlify.app`.
- The admin supplier-status API now rejects approval for business types outside `marketplace_supplier` and `restaurant`; a regression assertion was added. This is an application-layer guard in the PR, not a production policy change.
- Static review reconfirmed supplier product listing/creation/update require a valid bearer user, an owned approved supplier record, and a launch-eligible business type. Supplier edits return products to inactive moderation and clear customer-facing price/storefront fields. Draft image upload is size-limited, content-signature checked, owner-scoped, and stored privately.
- Local service request intake remains source-locked off (`localRequestIntakeReady() === false`); environment variables cannot override that lock.
- The authenticated Vercel role acceptance gate remains incomplete because the repository Actions bypass secret is not configured. The passing unauthenticated smoke/protection jobs do not prove customer, supplier, restaurant, or admin sign-in flows.
- PR #202 remains Draft/Open/Unmerged. No production database or Auth setting was changed. The six hardening migrations remain unapplied to production pending SQL/live-object reconciliation, backup/rollback preparation, and explicit approval. Real orders, payments, refunds, payouts, and courier dispatch remain disabled.


## Final verification refresh — 2027-01-02, workflow run #809

- Verified PR head: `6e77a1fd4756cbc468ab615bff95934c4b3f711ecdb29a03c245a2d25f83a0dc`.
- Workflow run #809 completed with all five jobs successful. The migration job replayed all migrations from an empty isolated Supabase instance and completed the explicit launch-scope ACL/RLS assertion step successfully.
- Vercel and Netlify status checks for this exact head both report success. This confirms deploy previews, not production promotion.
- Read-only production inspection confirms the six launch-hardening migrations are still absent from `supabase_migrations.schema_migrations`. Existing live policies still permit grocery in supplier onboarding/product insert and draft-image access paths; the PR migrations narrow these to marketplace suppliers and restaurants while preserving legacy grocery records.
- Production storage buckets remain configured as expected: `product-drafts` private and `product-images` public. The current draft bucket limit is 5 MiB.
- Read-only production counts remain zero for orders, order items, local order requests, payment intents, payment events, and payment refunds.
- Supabase Security Advisor currently reports one warning: leaked-password protection disabled; no critical security findings were returned.
- No production DDL, data mutation, Auth setting change, merge, or production deployment was performed. PR #202 remains draft/unmerged. Role-authenticated acceptance is still outstanding because the Vercel protected-preview bypass credential is not configured.


## Verification refresh — workflow run #810 and follow-up production ACL review

- PR #202 head tested: `088abfc261b46dc0e77ee2dda23d5b4ab960ebe6cf5052f76321b8a5d211afd8`.
- GitHub Actions run #810 completed successfully; all five jobs passed: build, concurrency integration, clean Supabase migration replay, launch-scope ACL/RLS assertions, and preview/protection checks.
- The Vercel and Netlify deployment status checks for this head both report success. These results verify protected preview deployment, not authenticated application role flows.
- A further read-only production grant inspection found no table-level or column-level UPDATE grant for `anon` or `authenticated` on `suppliers`, `profiles`, or `products`. This reduces the risk of direct client-side modification of supplier approval/profile roles through ordinary PostgREST grants. Application service routes still require authenticated role acceptance tests.
- The live policies still permit grocery in supplier creation, product submission, and draft-image paths. Authenticated users still have broad SELECT on the raw `products` table, although the supplier cost columns are not granted. The six PR migrations address the launch-scope restrictions and raw product column grants, but are not applied to production.
- Static review of the six SQL migrations confirms they preserve historical grocery rows, restrict new supplier onboarding and product/draft-image access to approved marketplace suppliers and restaurants, and place storefront approval helpers in the non-exposed `private` schema.
- Supabase Security Advisor still reports one warning: leaked-password protection disabled. No Auth setting was changed.
- Run #810 completed with success. PR #202 remains Draft/Open/Unmerged. No production DDL, data mutation, merge, or production deployment was performed. Authenticated customer/supplier/admin acceptance, migration reconciliation, and explicit production change approval remain release gates.
