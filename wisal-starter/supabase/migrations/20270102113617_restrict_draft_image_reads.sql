-- Draft-image reads are limited to folders belonging to currently approved launch partners.
-- This includes administrators: legacy grocery and orphaned folders remain unreadable
-- through browser Storage policies. Service-role moderation remains server-side.
DROP POLICY IF EXISTS "WISAL suppliers read own draft product images" ON storage.objects;

CREATE POLICY "WISAL suppliers read own draft product images"
ON storage.objects
FOR SELECT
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
