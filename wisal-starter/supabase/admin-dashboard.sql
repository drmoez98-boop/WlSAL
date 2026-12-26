-- WISAL admin dashboard policies.
-- The administrator account is already promoted separately and this file
-- must not change account roles. Apply before the private supplier-pricing migration.

DROP POLICY IF EXISTS "Admins can view all suppliers" ON public.suppliers;
CREATE POLICY "Admins can view all suppliers"
ON public.suppliers FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

DROP POLICY IF EXISTS "Admins can update suppliers" ON public.suppliers;
CREATE POLICY "Admins can update suppliers"
ON public.suppliers FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- Product review is SELECT-only in the table. Price changes and publication
-- must go through the admin-checked SECURITY DEFINER RPC functions.
-- Do not grant direct UPDATE on products to authenticated users.
