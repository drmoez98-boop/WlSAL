-- Legacy grocery suppliers remain available for historical/admin review only.
-- Prevent them from deleting draft catalog images directly through Storage.
-- Administrators retain moderation/cleanup access to draft images.
DROP POLICY IF EXISTS "WISAL suppliers delete own draft product images" ON storage.objects;

CREATE POLICY "WISAL suppliers delete own draft product images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'product-drafts'
  AND (
    EXISTS (
      SELECT 1 FROM public.suppliers s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.user_id = (SELECT auth.uid())
        AND s.status = 'approved'
        AND s.business_type IN ('marketplace_supplier', 'restaurant')
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
    )
  )
);
