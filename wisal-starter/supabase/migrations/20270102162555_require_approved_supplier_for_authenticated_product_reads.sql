-- Ensure authenticated SELECT policies cannot bypass current supplier approval.
-- PostgreSQL combines permissive policies with OR, so the older authenticated
-- policy's active/priced branch must carry the same supplier eligibility check
-- as the public storefront policy. Supplier owners retain access to their own
-- rows for management, and admins retain full administrative visibility.

DROP POLICY IF EXISTS "Authenticated can view allowed products" ON public.products;

CREATE POLICY "Authenticated can view allowed products"
ON public.products
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
  )
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = products.supplier_id
      AND s.user_id = (SELECT auth.uid())
  )
  OR (
    is_active = true
    AND customer_price IS NOT NULL
    AND NULLIF(BTRIM(storefront_name), '') IS NOT NULL
    AND private.wisal_supplier_is_approved(supplier_id)
  )
);
