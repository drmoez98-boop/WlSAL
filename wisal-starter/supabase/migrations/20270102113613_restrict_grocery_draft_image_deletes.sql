-- Legacy grocery supplier rows remain available for historical review only.
-- Restrict direct draft-image deletion to the owning approved launch partner or
-- an administrator acting on that same approved marketplace/restaurant folder.
DROP POLICY IF EXISTS "WISAL suppliers delete own draft product images" ON storage.objects;

CREATE POLICY "WISAL suppliers delete own draft product images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'product-drafts'
  AND EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id::text = (storage.foldername(name))[1]
      AND s.status = 'approved'
      AND s.business_type IN ('marketplace_supplier', 'restaurant')
      AND (
        s.user_id = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
        )
      )
  )
);
