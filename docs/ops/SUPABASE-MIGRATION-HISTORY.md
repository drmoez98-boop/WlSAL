# WISAL Supabase migration history

This record was reconciled against the live project's `supabase_migrations.schema_migrations` table on 2026-12-31. The queries were read-only.

## Restored applied migrations

Eight migrations were present in the live database history but had no corresponding SQL file in the repository. Their recorded SQL statements have been restored under their exact applied version identifiers:

- `20261227193030_secure_profile_roles_and_supplier_review.sql`
- `20261227193110_admin_product_moderation_policy.sql`
- `20261227193215_harden_storefront_view_and_auth_trigger.sql`
- `20261227203643_set_launch_commission_defaults_to_three_percent.sql`
- `20261227204026_remove_supplier_commission_model.sql`
- `20261227213648_supplier_financial_ledger.sql`
- `20261228154204_remove_wisal_fee_entry_type.sql`
- `20261228193005_restrict_self_service_profile_and_supplier_updates.sql`

## Applied version alignment

Eight other migrations already existed in the repository but their filename version prefixes did not match the versions recorded in the live database. They have been renamed and their SQL restored from the recorded migration statements:

- `20261227204432_enforce_pending_supplier_self_registration.sql`
- `20261227204605_restrict_public_categories_to_active.sql`
- `20261227204716_harden_admin_product_rpc_permissions.sql`
- `20261228032755_add_partner_activity_type_and_location.sql`
- `20261230195043_restrict_anonymous_raw_product_columns.sql`
- `20261230195155_consolidate_permissive_rls_policies.sql`
- `20261231030429_restrict_legacy_cafe_database_flows.sql`
- `20261231034223_optimize_local_request_read_policy.sql`

This alignment prevents a migration tool from treating already-applied SQL as pending merely because the repository filename used a different timestamp.

## Historical pricing note

The 3% default migration is retained solely because it exists in the applied history. It is immediately superseded by `remove_supplier_commission_model`, which drops the commission columns/table. The current WISAL model has no percentage commission: internal supplier supply cost plus approved landed costs plus WISAL margin.

The supplier financial ledger is read-only metadata in the current product. Its historical `wisal_fee` entry type was removed by a later migration. It does not enable transfers, supplier payouts, or payment collection.

## Reconciliation still required

The repository also contains `20261228030000_public_storefront_and_admin_product_reads.sql`, which is not listed in the live database migration history. The live database does contain the privacy-safe storefront view and admin product RPC. Equivalent objects may have been created through another recorded migration or a direct SQL operation. Do not apply this repository-only migration to production until its full SQL is compared against the live view, functions, grants, and RLS policies.

## Operational rule

This PR only restores source history. **Do not re-apply these files to the existing production database.** No SQL was executed against the live database during this reconciliation. Production migrations must be reviewed against the live schema, applied through the migration workflow, and recorded in the repository in the same change.


## Live ledger reconciliation refresh — 2027-01-01

A fresh read-only comparison was performed against the active production project's migration ledger and the current `main` tree.

- Production project status: `ACTIVE_HEALTHY`, PostgreSQL `17.12.0.002`.
- Live migration ledger: **39 entries**.
- Repository migration directory: **46 SQL files**.
- **37 of the 39 live entries** have a repository file with the same canonical migration name after normalizing the leading `wisal_` prefix and historical embedded timestamp suffixes. Many of these intentionally have different 14-digit version prefixes; compare canonical names as well as version strings.
- **Two live entries still have no canonical-name match in the repository**:
  - `20261231104302_wisal_order_notification_outbox_20261227000100`
  - `20261231104311_wisal_secure_order_lifecycle_20261227000200`
  Their implementation may be represented by later files under changed names, but that equivalence has not been proven by a full SQL diff. Preserve the exact live history and resolve these through source-level comparison before any clean replay.
- **Nine repository files have no canonical-name match in the live ledger**:
  - `20261228030000_public_storefront_and_admin_product_reads.sql`
  - `20261231120000_payment_ledger_sandbox_foundation.sql`
  - `20261231235900_wisal_concurrent_checkout_idempotency.sql`
  - `20261231240001_wisal_double_entry_journal_foundation.sql`
  - `20270101000000_wisal_tap_capture_double_entry_posting.sql`
  - `20270101010000_wisal_tap_refund_workflow.sql`
  - `20270101020000_wisal_private_order_cost_snapshots.sql`
  - `20270101025000_wisal_restore_checkout_idempotency.sql`
  - `20270101050000_wisal_tap_charge_monotonicity.sql`
- The eight finance/checkout files after the historical sandbox foundation are repository-side work not recorded in the live ledger; CI coverage does not mean they are deployed. The sandbox foundation file also remains unmatched and must be reviewed separately rather than assumed applied.
- The live database's read-only object inventory confirms the current production schema includes the private payment tables, order notification outbox, order lifecycle history, and privacy-safe storefront view. Object presence alone does not prove that every repository migration's SQL is identical to the live definition.

### Safe next actions

1. Retrieve and compare the recorded definitions for the two unmatched live migration entries with the corresponding repository migrations and document exact equivalence or required restoration.
2. Diff the repository-only storefront/admin migration against the live view, RPCs, grants, and policies. Do not replay it on production.
3. Build a Supabase-compatible disposable baseline that represents the schema immediately before the first recorded migration; then run the complete ordered migration sequence and restore test there.
4. Keep production unchanged until the baseline replay, schema diff, backup/restore, and security checks pass and a separate production change is reviewed and approved.

This refresh is documentation-only. It does not alter production schema, migration history, environment variables, launch gates, or transaction state. Real order intake, payment collection, refunds, supplier payouts, and courier dispatch remain disabled.
