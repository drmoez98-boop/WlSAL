# WISAL Supabase migration history

This record was reconciled against the live project's `supabase_migrations.schema_migrations` table on 2026-12-31. The query was read-only.

## Restored applied migrations

Eight migrations were present in the live database history but had no corresponding SQL file in the repository. Their recorded SQL statements have now been restored under their exact applied version identifiers:

- `20261227193030_secure_profile_roles_and_supplier_review.sql`
- `20261227193110_admin_product_moderation_policy.sql`
- `20261227193215_harden_storefront_view_and_auth_trigger.sql`
- `20261227203643_set_launch_commission_defaults_to_three_percent.sql`
- `20261227204026_remove_supplier_commission_model.sql`
- `20261227213648_supplier_financial_ledger.sql`
- `20261228154204_remove_wisal_fee_entry_type.sql`
- `20261228193005_restrict_self_service_profile_and_supplier_updates.sql`

These files reproduce already-applied history. **Do not re-apply them to the existing production database.** No SQL was executed against the live database during this reconciliation.

## Historical pricing note

The 3% default migration is retained solely because it exists in the applied history. It is immediately superseded by `remove_supplier_commission_model`, which drops the commission columns/table. The current WISAL model has no percentage commission: internal supplier supply cost plus approved landed costs plus WISAL margin.

The supplier financial ledger is read-only metadata in the current product. Its historical `wisal_fee` entry type was removed by a later migration. It does not enable transfers, supplier payouts, or payment collection.

## Reconciliation still required

The repository also contains `20261228030000_public_storefront_and_admin_product_reads.sql`, which is not listed in the live database migration history. The live database does contain the privacy-safe storefront view and admin product RPC. This indicates that equivalent objects may have been created through another recorded migration or a direct SQL operation. Do not apply this repository-only migration to production until its full SQL is compared against the live view, functions, grants, and RLS policies.

Several repository migration filenames have timestamps different from the live version identifiers, although their migration names match. The migration names and SQL definitions should be compared before using the repository as a clean-room bootstrap source.

## Operational rule

Production migrations must be reviewed against the live schema, applied through the migration workflow, and recorded in the repository in the same change. Never use this historical recovery PR as permission to re-run migrations or modify production data.
