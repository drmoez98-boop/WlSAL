-- Consolidate equivalent permissive policies without changing who can read or update rows.
-- Keep public anonymous storefront access separate from authenticated supplier/admin access.
DROP POLICY IF EXISTS "Public can view priced active WISAL products" ON public.products;
DROP POLICY IF EXISTS "Suppliers read own products" ON public.products;

CREATE POLICY "Public can view priced active WISAL products"
ON public.products FOR SELECT TO anon
USING (is_active = true AND customer_price IS NOT NULL);

CREATE POLICY "Authenticated can view allowed products"
ON public.products FOR SELECT TO authenticated
USING (
  (is_active = true AND customer_price IS NOT NULL)
  OR EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = products.supplier_id
      AND s.user_id = (SELECT auth.uid())
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);

DROP POLICY IF EXISTS "Admins can view all suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Users can view own supplier record" ON public.suppliers;
CREATE POLICY "Users and admins can view allowed suppliers"
ON public.suppliers FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);

DROP POLICY IF EXISTS "Admins can update suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Users can update own supplier record" ON public.suppliers;
CREATE POLICY "Users and admins can update allowed supplier records"
ON public.suppliers FOR UPDATE TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
)
WITH CHECK (
  user_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);

DROP POLICY IF EXISTS "Admins read all financial entries" ON public.supplier_financial_entries;
DROP POLICY IF EXISTS "Supplier reads own financial entries" ON public.supplier_financial_entries;
CREATE POLICY "Suppliers and admins read allowed financial entries"
ON public.supplier_financial_entries FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = supplier_financial_entries.supplier_id
      AND s.user_id = (SELECT auth.uid())
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);

