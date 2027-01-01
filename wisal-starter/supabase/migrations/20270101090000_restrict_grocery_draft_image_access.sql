-- Keep legacy grocery supplier rows for history, but close direct draft-image uploads
-- to deferred grocery partners. Launch image uploads are marketplace and restaurant only.
DROP POLICY IF EXISTS "WISAL approved suppliers upload own draft product images" ON storage.objects;
CREATE POLICY "WISAL approved suppliers upload own draft product images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'product-drafts'
  AND EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id::text = (storage.foldername(name))[1]
      AND s.user_id = (SELECT auth.uid())
      AND s.status = 'approved'
      AND s.business_type IN ('marketplace_supplier', 'restaurant')
  )
);

DROP POLICY IF EXISTS "WISAL approved suppliers update own draft product images" ON storage.objects;
CREATE POLICY "WISAL approved suppliers update own draft product images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'product-drafts'
  AND (
    EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.user_id = (SELECT auth.uid())
        AND s.status = 'approved'
        AND s.business_type IN ('marketplace_supplier', 'restaurant')
    )
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
    )
  )
)
WITH CHECK (
  bucket_id = 'product-drafts'
  AND (
    EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.user_id = (SELECT auth.uid())
        AND s.status = 'approved'
        AND s.business_type IN ('marketplace_supplier', 'restaurant')
    )
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
    )
  )
);
