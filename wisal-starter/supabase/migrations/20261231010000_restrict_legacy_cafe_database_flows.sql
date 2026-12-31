-- Keep legacy cafe supplier rows for historical continuity, but block new cafe registrations and product submissions.
DROP POLICY IF EXISTS "Users can insert own supplier record" ON public.suppliers;
CREATE POLICY "Users can insert own supplier record"
ON public.suppliers
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) = user_id
  AND status = 'pending'
  AND business_type IN ('marketplace_supplier', 'restaurant', 'grocery')
);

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
      AND s.business_type IN ('marketplace_supplier', 'restaurant', 'grocery')
  )
);
