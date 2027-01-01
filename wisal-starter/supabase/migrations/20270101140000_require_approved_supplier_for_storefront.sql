-- Keep public storefront visibility tied to a currently approved launch partner.
-- The supplier helper is used by the products RLS policy. The product helper
-- lets the security-invoker storefront view validate approval without requiring
-- callers to receive SELECT on the private products.supplier_id column.
CREATE OR REPLACE FUNCTION public.wisal_supplier_is_approved(p_supplier_id uuid)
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

REVOKE ALL ON FUNCTION public.wisal_supplier_is_approved(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wisal_supplier_is_approved(uuid) TO anon, authenticated;

-- Do not expose supplier_id merely to satisfy a security-invoker view predicate.
-- This function accepts only the public product UUID and performs the private
-- supplier join with its own definer privileges.
CREATE OR REPLACE FUNCTION public.wisal_product_supplier_is_approved(p_product_id uuid)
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

REVOKE ALL ON FUNCTION public.wisal_product_supplier_is_approved(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wisal_product_supplier_is_approved(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Public can view priced active WISAL products" ON public.products;
CREATE POLICY "Public can view priced active WISAL products"
ON public.products
FOR SELECT
TO anon, authenticated
USING (
  is_active = true
  AND customer_price IS NOT NULL
  AND nullif(btrim(storefront_name), '') IS NOT NULL
  AND public.wisal_supplier_is_approved(supplier_id)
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
  AND public.wisal_product_supplier_is_approved(id);
