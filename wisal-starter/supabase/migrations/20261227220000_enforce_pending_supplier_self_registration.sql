-- Prevent self-registered suppliers from inserting an already-approved store.
-- The authenticated user may create only their own pending supplier record.
DROP POLICY IF EXISTS "Users can insert own supplier record" ON public.suppliers;

CREATE POLICY "Users can insert own supplier record"
ON public.suppliers
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) = user_id
  AND status = 'pending'
);
