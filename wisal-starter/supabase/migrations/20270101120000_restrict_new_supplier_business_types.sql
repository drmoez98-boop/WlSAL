-- Preserve historical grocery supplier records while preventing new grocery
-- partner registrations. Launch onboarding is limited to marketplace suppliers
-- and restaurants; this is an RLS boundary, not only a UI restriction.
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
