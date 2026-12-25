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
    storefront_description = COALESCE(storefront_description, description),
    storefront_image_url = COALESCE(storefront_image_url, image_url);

-- Never expose legacy supplier-entered prices as customer prices.
-- Existing listings are paused until WISAL reviews and prices them.
UPDATE public.products SET is_active = false, customer_price = NULL;

ALTER TABLE public.products
  ALTER COLUMN supplier_supply_price SET NOT NULL;

ALTER TABLE public.products
  ADD CONSTRAINT products_supplier_supply_price_positive
    CHECK (supplier_supply_price > 0),
  ADD CONSTRAINT products_internal_costs_nonnegative
    CHECK (shipping_cost >= 0 AND customs_cost >= 0 AND other_costs >= 0 AND wisal_margin >= 0),
  ADD CONSTRAINT products_customer_price_nonnegative
    CHECK (customer_price IS NULL OR customer_price > 0);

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
  EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = products.supplier_id
      AND s.user_id = auth.uid()
      AND s.status = 'approved'
  )
);

CREATE POLICY "Suppliers update own products"
ON public.products FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = products.supplier_id AND s.user_id = auth.uid() AND s.status = 'approved'
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = products.supplier_id AND s.user_id = auth.uid() AND s.status = 'approved'
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  )
);

GRANT SELECT, INSERT, UPDATE ON public.products TO authenticated;
REVOKE ALL ON public.products FROM anon;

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
  storefront_image_url AS image_url
FROM public.products
WHERE is_active = true AND customer_price IS NOT NULL;

GRANT SELECT ON public.wisal_storefront_products TO anon, authenticated;
