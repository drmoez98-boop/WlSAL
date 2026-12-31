# WISAL live Supabase schema inventory

**Read-only inspection date:** 2026-12-31  
**Project:** `morcqcrhfpwrmmrrmhoa`  
**Observed health:** `ACTIVE_HEALTHY` (PostgreSQL 17.12)

This is an inventory of the live public schema, not a migration and not a clean-room bootstrap script. No production rows or schema objects were changed during the inspection.

## Public tables

RLS is enabled on all eight public tables inspected.

| Table | Purpose and important columns |
|---|---|
| `profiles` | User profile keyed to `auth.users.id`; editable `full_name` and `phone`; protected `role` constrained to customer/supplier/admin. |
| `suppliers` | Partner record, unique `user_id`, `store_name`, `status` (pending/approved/rejected), `business_type`, `city`, `country`. Legacy cafe values remain in the database constraint for historical rows, but RLS blocks new cafe registration/product submissions. |
| `categories` | Category name, creation date, and `is_active`. Public read policy exposes active categories. |
| `products` | Supplier/category references, source-side `name/description/price/image_url`, internal `supplier_supply_price`, `shipping_cost`, `customs_cost`, `other_costs`, `wisal_margin`, calculated `customer_price`, and customer-facing `storefront_*` fields. |
| `orders` | Existing order header structure: customer, total amount, status, created date. RLS is enabled, but there are no client policies or anon/authenticated table grants. |
| `order_items` | Existing order line structure: order/product/supplier references, quantity, unit price, created date. RLS is enabled, but there are no client policies or anon/authenticated table grants. |
| `supplier_financial_entries` | Internal read-only ledger metadata: supplier, entry type (sale/refund/payout/adjustment), amount, SAR currency, status, reference/description, effective/created dates. It is not a payment rail or proof of transfer. |
| `local_order_requests` | Customer inquiry intake: request type/description/quantity, preferred merchant, city/district/address/phone, status, internal `admin_notes`, timestamps. This is not a paid order or courier dispatch. |

## Row-level security policies

- `profiles`: authenticated users can read/update their own row; column grants restrict self-service updates to profile fields, not the authorization role.
- `suppliers`: authenticated users can insert only their own pending non-cafe partner record; read/update is scoped to the owner or an admin. Column grants and triggers prevent self-approval or role escalation.
- `categories`: anon/authenticated SELECT is restricted to active categories; admin-only update.
- `products`: anon sees only active priced rows; authenticated reads active priced rows, own supplier rows, or admin-visible rows. Approved non-cafe suppliers can submit inactive/unpriced products. Product moderation is admin-only.
- `supplier_financial_entries`: supplier owner or admin SELECT only; no browser write policy.
- `local_order_requests`: customer owner or admin SELECT only; customer intake and admin updates use server APIs, not direct browser writes.
- `orders` and `order_items`: RLS enabled with no policies and no anon/authenticated SELECT grants. Real order flows remain disabled.

## Explicitly verified privacy boundaries

| Check | anon | authenticated |
|---|---:|---:|
| Read `products.supplier_supply_price` | denied | denied |
| Read `local_order_requests.admin_notes` | denied | denied |
| Read `orders` | denied | denied |
| Read `order_items` | denied | denied |

The customer storefront reads from `wisal_storefront_products`, which exposes only: `id`, `category_id`, storefront name/description, customer price, stock, storefront image URL, and creation date. Its live options are `security_barrier=true` and `security_invoker=true`; it filters to active products with a non-null customer price.

## Functions and triggers

Public functions found in the live schema:

- `admin_update_supplier_status(uuid, text)`
- `handle_new_user()`
- `prevent_profile_role_escalation()`
- `prevent_supplier_self_approval()`
- `wisal_admin_list_products()`
- `wisal_admin_save_product(...)`
- `wisal_admin_set_product_active(uuid, boolean)`

The four privileged SECURITY DEFINER functions independently check `auth.uid()` and `profiles.role = 'admin'`; anon cannot execute them. The profile and supplier BEFORE UPDATE triggers prevent self-service changes to role and approval status.

## Indexes

Notable operational indexes include:

- `products`: supplier and category
- `orders`: customer
- `order_items`: order, product, supplier
- `supplier_financial_entries`: supplier + effective date
- `local_order_requests`: customer + created date; status + created date
- Primary/unique indexes for table IDs and `suppliers.user_id`

## Remaining source-of-truth gap

The migration history now contains 21 applied entries and PR #85 restores the missing SQL files and aligns the eight mismatched filename versions. However, the live `wisal_storefront_products` view has no corresponding CREATE VIEW migration in the recorded history, while a later migration changes its security options. The repository-only `20261228030000_public_storefront_and_admin_product_reads.sql` also is not listed in the live migration history. These baseline differences are documented in `SUPABASE-MIGRATION-HISTORY.md`; do not apply the repository-only migration to production until the complete baseline is reconciled.

The Supabase organization is on the Free plan. Leaked Password Protection remains disabled; current Supabase documentation requires Pro or higher for that feature. This inspection did not change the plan or Auth settings.
