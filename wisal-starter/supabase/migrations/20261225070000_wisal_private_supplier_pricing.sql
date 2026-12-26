-- WISAL: separate supplier sourcing data from the customer-facing catalog.
-- Apply in Supabase SQL Editor before deploying this branch.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS supplier_supply_price numeric(12,2),
  ADD COLUMN IF NOT EXISTS shipping_cost numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS customs_cost numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS other_costs numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wisal_margin numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS customer_price numeric(12,2),
  ADD COLUMN IF NOT EXISTS storefront_name text,
  ADD COLUMN IF NOT EXISTS storefront_description text,
  ADD COLUMN IF NOT EXISTS storefront_image_url text;

-- Existing supplier-entered prices are retained as internal supply prices.
UPDATE public.products
SET supplier_supply_price = COALESCE(supplier_supply_price, price),
    storefront_name = COALESCE(storefront_name, name),
    storefront_description = COALESCE(storefront_description, description);

-- Pause only products that still have no WISAL-approved customer price.
-- This remains safe if the migration is reviewed or re-run after launch:
-- already priced/published products and their storefront images are preserved.
UPDATE public.products
SET is_active = false
WHERE customer_price IS NULL;

-- Fail clearly before enforcing constraints if legacy product rows have no
-- usable supplier price. This avoids silently inventing a source price.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.products
    WHERE supplier_supply_price IS NULL OR supplier_supply_price <= 0
  ) THEN
    RAISE EXCEPTION 'Migration paused: one or more products have a missing or non-positive supplier price. Review legacy product rows before retrying.';
  END IF;
END $$;

ALTER TABLE public.products
  ALTER COLUMN supplier_supply_price SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_supplier_supply_price_positive') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_supplier_supply_price_positive
      CHECK (supplier_supply_price > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_internal_costs_nonnegative') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_internal_costs_nonnegative
      CHECK (shipping_cost >= 0 AND customs_cost >= 0 AND other_costs >= 0 AND wisal_margin >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_customer_price_nonnegative') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_customer_price_nonnegative
      CHECK (customer_price IS NULL OR customer_price > 0);
  END IF;
END $$;

-- Remove all previous product policies so the old public table path cannot
-- reveal supplier IDs, source prices, or supplier-submitted media.
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.products', p.policyname);
  END LOOP;
END $$;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Suppliers read own products"
ON public.products FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = products.supplier_id AND s.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  )
);

CREATE POLICY "Approved suppliers submit products"
ON public.products FOR INSERT TO authenticated
WITH CHECK (
  is_active = false
  AND customer_price IS NULL
  AND EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = products.supplier_id
      AND s.user_id = auth.uid()
      AND s.status = 'approved'
  )
);

-- Strip inherited table privileges, then grant suppliers only the minimum
-- needed to submit and review their own source product records.
REVOKE ALL ON public.products FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.products TO authenticated;
GRANT INSERT (supplier_id, category_id, name, description, price, supplier_supply_price, stock, image_url, is_active)
ON public.products TO authenticated;

-- The public catalog deliberately contains only WISAL-approved presentation
-- fields. Supplier IDs, source URLs, supply price, costs, and margin are absent.
DROP VIEW IF EXISTS public.wisal_storefront_products;
CREATE VIEW public.wisal_storefront_products
WITH (security_barrier = true)
AS
SELECT
  id,
  category_id,
  storefront_name AS name,
  storefront_description AS description,
  customer_price AS price,
  stock,
  storefront_image_url AS image_url,
  created_at
FROM public.products
WHERE is_active = true AND customer_price IS NOT NULL;

GRANT SELECT ON public.wisal_storefront_products TO anon, authenticated;

-- Pricing and publishing are admin-only SECURITY DEFINER operations.
-- Suppliers have no direct UPDATE privilege and cannot write customer pricing columns.
CREATE OR REPLACE FUNCTION public.wisal_admin_save_product(
  p_product_id uuid,
  p_shipping_cost numeric,
  p_customs_cost numeric,
  p_other_costs numeric,
  p_wisal_margin numeric,
  p_storefront_name text,
  p_storefront_description text,
  p_storefront_image_url text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'admin access required';
  END IF;
  IF p_shipping_cost < 0 OR p_customs_cost < 0 OR p_other_costs < 0 OR p_wisal_margin < 0
     OR p_storefront_name IS NULL OR btrim(p_storefront_name) = '' THEN
    RAISE EXCEPTION 'invalid pricing or storefront fields';
  END IF;
  UPDATE public.products
  SET shipping_cost = p_shipping_cost,
      customs_cost = p_customs_cost,
      other_costs = p_other_costs,
      wisal_margin = p_wisal_margin,
      customer_price = round(supplier_supply_price + p_shipping_cost + p_customs_cost + p_other_costs + p_wisal_margin, 2),
      storefront_name = btrim(p_storefront_name),
      storefront_description = NULLIF(btrim(p_storefront_description), ''),
      storefront_image_url = NULLIF(btrim(p_storefront_image_url), '')
  WHERE id = p_product_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'product not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.wisal_admin_set_product_active(
  p_product_id uuid,
  p_is_active boolean
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'admin access required';
  END IF;
  IF p_is_active AND NOT EXISTS (
    SELECT 1 FROM public.products WHERE id = p_product_id AND customer_price IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'set customer price before publishing';
  END IF;
  UPDATE public.products SET is_active = p_is_active WHERE id = p_product_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'product not found'; END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.wisal_admin_save_product(uuid,numeric,numeric,numeric,numeric,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.wisal_admin_set_product_active(uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wisal_admin_save_product(uuid,numeric,numeric,numeric,numeric,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wisal_admin_set_product_active(uuid,boolean) TO authenticated;
