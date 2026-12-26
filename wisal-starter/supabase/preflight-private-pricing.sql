-- WISAL read-only preflight for the private supplier-pricing migration.
-- This script performs SELECTs only. It does not modify data, policies, or privileges.
-- Run it in Supabase SQL Editor and review every result before applying any setup SQL.

-- 1) Product columns and nullability: confirms the live schema the app will use.
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'products'
ORDER BY ordinal_position;

-- 2) Existing product data: identify rows that would stop the migration,
-- and count listings that the migration will pause.
SELECT
  count(*) AS total_products,
  count(*) FILTER (WHERE price IS NULL OR price <= 0) AS missing_or_nonpositive_legacy_prices,
  count(*) FILTER (WHERE is_active IS TRUE) AS currently_active_products,
  count(*) FILTER (WHERE supplier_id IS NULL) AS products_without_supplier
FROM public.products;

-- 3) Supplier and profile roles: verify admin setup and supplier workflow.
SELECT status, count(*) AS supplier_count
FROM public.suppliers
GROUP BY status
ORDER BY status;

SELECT role, count(*) AS profile_count
FROM public.profiles
GROUP BY role
ORDER BY role;

-- 4) Verify the intended WISAL admin account is confirmed and inspect its role.
SELECT
  u.email,
  (u.email_confirmed_at IS NOT NULL) AS email_confirmed,
  p.role
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE lower(u.email) = lower('wisalmarketplace@gmail.com');

-- 5) Existing policies: important because the pricing migration replaces
-- every current policy on products.
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('products', 'suppliers', 'profiles', 'orders', 'order_items')
ORDER BY tablename, policyname;

-- 6) Existing table privileges, including whether public/anonymous access exists.
SELECT
  table_name,
  grantee,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('products', 'suppliers', 'profiles', 'orders', 'order_items')
  AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY table_name, grantee, privilege_type;

-- 7) Current views and order-related schema, to avoid duplicating existing work.
SELECT table_name, table_type
FROM information_schema.tables
WHERE table_schema = 'public'
  AND (table_name ILIKE '%order%' OR table_name = 'wisal_storefront_products')
ORDER BY table_name;

SELECT
  table_name,
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('orders', 'order_items')
ORDER BY table_name, ordinal_position;

-- 8) Financial foundation compatibility checks (read-only).
-- Confirm these columns exist before running the financial migration.
SELECT
  table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'orders' AND column_name IN ('id', 'customer_id', 'total_amount', 'status')) OR
    (table_name = 'order_items' AND column_name IN ('id', 'order_id', 'supplier_id')) OR
    (table_name = 'commissions' AND column_name IN ('id', 'commission_rate', 'commission_amount'))
  )
ORDER BY table_name, ordinal_position;

-- Required-column checklist: any FALSE result must be resolved before applying
-- the financial foundation migration.
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='orders' AND column_name='customer_id') AS orders_customer_id_exists,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='orders' AND column_name='total_amount') AS orders_total_amount_exists,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='order_items' AND column_name='supplier_id') AS order_items_supplier_id_exists,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='commissions' AND column_name='commission_amount') AS commissions_commission_amount_exists;
