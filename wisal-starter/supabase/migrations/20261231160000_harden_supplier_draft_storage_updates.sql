-- Revalidate supplier approval on direct Storage object updates.
-- The server upload route already checks approval; this policy keeps the
-- Storage API boundary equally strict if a client bypasses that route.
DROP POLICY IF EXISTS "WISAL suppliers update own draft product images" ON storage.objects;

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
        AND s.business_type IN ('marketplace_supplier', 'restaurant', 'grocery')
    )
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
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
        AND s.business_type IN ('marketplace_supplier', 'restaurant', 'grocery')
    )
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
    )
  )
);
