DROP POLICY IF EXISTS "Users can insert own supplier record" ON public.suppliers;
CREATE POLICY "Users can insert own supplier record"
ON public.suppliers
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) = user_id
  AND status = 'pending'
);
