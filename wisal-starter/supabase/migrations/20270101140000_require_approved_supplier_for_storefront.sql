-- Keep public storefront visibility tied to a currently approved launch partner.
-- These narrowly scoped SECURITY DEFINER helpers live in the non-exposed
-- private schema. PostgREST must not expose this schema; callers need USAGE and
-- EXECUTE only so RLS/view evaluation can invoke the predicates.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.wisal_supplier_is_approved(p_supplier_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = p_supplier_id
      AND s.status = 'approved'
      AND s.business_type IN ('marketplace_supplier', 'restaurant')
  );
$function$;

REVOKE ALL ON FUNCTION private.wisal_supplier_is_approved(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.wisal_supplier_is_approved(uuid) TO anon, authenticated;

-- This predicate joins private product/supplier identity without granting
-- callers SELECT on products.supplier_id or exposing a public RPC endpoint.
CREATE OR REPLACE FUNCTION private.wisal_product_supplier_is_approved(p_product_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.products p
    JOIN public.suppliers s ON s.id = p.supplier_id
    WHERE p.id = p_product_id
      AND s.status = 'approved'
      AND s.business_type IN ('marketplace_supplier', 'restaurant')
  );
$function$;

REVOKE ALL ON FUNCTION private.wisal_product_supplier_is_approved(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.wisal_product_supplier_is_approved(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Public can view priced active WISAL products" ON public.products;
CREATE POLICY "Public can view priced active WISAL products"
ON public.products
FOR SELECT
TO anon, authenticated
USING (
  is_active = true
  AND customer_price IS NOT NULL
  AND nullif(btrim(storefront_name), '') IS NOT NULL
  AND private.wisal_supplier_is_approved(supplier_id)
);

CREATE OR REPLACE VIEW public.wisal_storefront_products
WITH (security_barrier = true, security_invoker = true)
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
WHERE is_active = true
  AND customer_price IS NOT NULL
  AND nullif(btrim(storefront_name), '') IS NOT NULL
  AND private.wisal_product_supplier_is_approved(id);

-- Remove the previously-created exposed RPCs. They must not remain callable
-- through public or PostgREST after this migration.
DROP FUNCTION IF EXISTS public.wisal_supplier_is_approved(uuid);
DROP FUNCTION IF EXISTS public.wisal_product_supplier_is_approved(uuid);
