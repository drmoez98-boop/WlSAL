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


## Restored the two missing live migration sources — 2027-01-01

A read-only query retrieved the exact recorded SQL statement arrays for the two previously unmatched live ledger entries. Their source has now been restored as files under the exact live version/name identifiers:

- `wisal-starter/supabase/migrations/20261231104302_wisal_order_notification_outbox_20261227000100.sql`
- `wisal-starter/supabase/migrations/20261231104311_wisal_secure_order_lifecycle_20261227000200.sql`

The restored contents are taken from `supabase_migrations.schema_migrations.statements`; no new SQL was executed on production. The repository migration directory now contains **48 SQL files**. All **39 live migration entries** now have a canonical-name source match in the repository. The remaining **nine repository-only files** are still not recorded as applied in the live ledger and must not be assumed deployed or replayed to production.

The two restored files are historical source recovery, not new production migrations. Their purpose is to make the migration history auditable and to support a future disposable clean-chain rehearsal. Before that rehearsal, compare their SQL with the later repository migrations that may supersede or refine these controls, and verify the full chain in an isolated Supabase-compatible database. Production schema, ledger, environment variables, launch gates, and transaction state remain unchanged.


## Notification recipient integrity follow-up — 2027-01-01

A further read-only schema comparison found that the live `order_notification_outbox` table has its `order_id` foreign key but **does not** have the intended `recipient_user_id -> auth.users(id)` foreign key declared by the later notification-table definition. The table currently has zero rows, so the orphan check returned zero as well.

A new pending migration, `20270101060000_wisal_notification_recipient_foreign_key.sql`, was added to the repository. It:
- checks for orphaned recipient IDs before changing the schema;
- aborts safely if any orphan exists;
- adds the foreign key with `ON DELETE RESTRICT` only when absent.

The disposable PostgreSQL integration fixture and runner now test both a valid recipient and rejection of an orphan recipient. This migration is **not applied to production**. It must pass CI and the complete migration review before a separate, backed-up production migration is considered.
