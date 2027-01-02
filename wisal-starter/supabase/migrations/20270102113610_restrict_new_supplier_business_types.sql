-- Preserve historical grocery supplier rows, but close all new registration and
-- product-submission paths to deferred activities. Launch onboarding and drafts
-- are limited to marketplace suppliers and restaurants at the database boundary.
DROP POLICY IF EXISTS "Users can insert own supplier record" ON public.suppliers;

CREATE POLICY "Users can insert own supplier record"
ON public.suppliers
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND status = 'pending'
  AND business_type IN ('marketplace_supplier', 'restaurant')
);

-- Defense in depth: the browser-facing INSERT policy must match the launch
-- activity scope even though authenticated direct product INSERT privileges
-- are revoked separately by the raw-product ACL migration.
DROP POLICY IF EXISTS "Approved suppliers submit products" ON public.products;

CREATE POLICY "Approved suppliers submit products"
ON public.products
FOR INSERT
TO authenticated
WITH CHECK (
  is_active = false
  AND customer_price IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = products.supplier_id
      AND s.user_id = (SELECT auth.uid())
      AND s.status = 'approved'
      AND s.business_type IN ('marketplace_supplier', 'restaurant')
  )
);
