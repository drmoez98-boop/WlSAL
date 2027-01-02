-- Keep the public storefront policy for signed-out visitors only.
-- Authenticated users are covered by the dedicated policy, which also
-- preserves supplier-owner and admin access without duplicate permissive rules.
DROP POLICY IF EXISTS "Public can view priced active WISAL products" ON public.products;

CREATE POLICY "Public can view priced active WISAL products"
ON public.products
FOR SELECT
TO anon
USING (
  is_active = true
  AND customer_price IS NOT NULL
  AND NULLIF(BTRIM(storefront_name), '') IS NOT NULL
  AND private.wisal_supplier_is_approved(supplier_id)
);
