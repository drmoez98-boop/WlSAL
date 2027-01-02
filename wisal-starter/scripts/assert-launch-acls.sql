-- Executable assertions for WISAL launch-scope security migrations.
-- Run only against the disposable local Supabase database after a clean migration replay.
DO $$
DECLARE
  col text;
  policy_row record;
  policy_count integer;
  policy_expr text;
  storefront_definition text;
  draft_bucket_public boolean;
  draft_bucket_limit bigint;
  draft_bucket_mimes text[];
  public_bucket_public boolean;
BEGIN
  SELECT public, file_size_limit, allowed_mime_types
  INTO draft_bucket_public, draft_bucket_limit, draft_bucket_mimes
  FROM storage.buckets WHERE id = 'product-drafts';
  IF NOT FOUND OR draft_bucket_public IS DISTINCT FROM false
     OR draft_bucket_limit IS DISTINCT FROM 5242880
     OR NOT (draft_bucket_mimes @> ARRAY['image/jpeg','image/png','image/webp']::text[])
     OR cardinality(draft_bucket_mimes) <> 3 THEN
    RAISE EXCEPTION 'Draft image bucket must be private, limited to 5 MiB, and restricted to JPEG/PNG/WebP';
  END IF;

  SELECT public INTO public_bucket_public
  FROM storage.buckets WHERE id = 'product-images';
  IF NOT FOUND OR public_bucket_public IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Published product image bucket must be public for customer storefront delivery';
  END IF;

  FOREACH col IN ARRAY ARRAY['supplier_id','name','description','price','image_url'] LOOP
    IF has_column_privilege('authenticated', 'public.products', col, 'SELECT') THEN
      RAISE EXCEPTION 'authenticated unexpectedly has SELECT on products.%', col;
    END IF;
  END LOOP;

  FOREACH col IN ARRAY ARRAY['category_id','description','image_url','is_active','name','price','stock','supplier_id'] LOOP
    IF has_column_privilege('authenticated', 'public.products', col, 'INSERT') THEN
      RAISE EXCEPTION 'authenticated unexpectedly has INSERT on products.%', col;
    END IF;
  END LOOP;

  SELECT count(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'suppliers'
    AND policyname = 'Users can insert own supplier record' AND cmd = 'INSERT'
    AND 'authenticated' = ANY(roles)
    AND with_check ILIKE '%marketplace_supplier%'
    AND with_check ILIKE '%restaurant%'
    AND with_check NOT ILIKE '%grocery%';
  IF policy_count <> 1 THEN
    RAISE EXCEPTION 'Supplier INSERT policy is missing or does not restrict launch types (found %)', policy_count;
  END IF;

  SELECT count(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'products'
    AND policyname = 'Approved suppliers submit products' AND cmd = 'INSERT'
    AND 'authenticated' = ANY(roles)
    AND with_check ILIKE '%marketplace_supplier%'
    AND with_check ILIKE '%restaurant%'
    AND with_check NOT ILIKE '%grocery%'
    AND with_check ILIKE '%status = ''approved''%'
    AND with_check ILIKE '%is_active = false%'
    AND with_check ILIKE '%customer_price IS NULL%';
  IF policy_count <> 1 THEN
    RAISE EXCEPTION 'Product INSERT policy is missing or does not restrict drafts to approved launch partners (found %)', policy_count;
  END IF;

  FOR policy_row IN
    SELECT policyname, cmd, qual, with_check FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname IN (
        'WISAL approved suppliers upload own draft product images',
        'WISAL approved suppliers update own draft product images',
        'WISAL suppliers delete own draft product images'
      )
  LOOP
    IF policy_row.cmd = 'INSERT' THEN policy_expr := coalesce(policy_row.with_check, '');
    ELSIF policy_row.cmd = 'UPDATE' THEN policy_expr := coalesce(policy_row.qual, '') || ' ' || coalesce(policy_row.with_check, '');
    ELSE policy_expr := coalesce(policy_row.qual, ''); END IF;

    IF policy_expr NOT ILIKE '%marketplace_supplier%' OR policy_expr NOT ILIKE '%restaurant%'
       OR policy_expr ILIKE '%grocery%' OR policy_expr NOT ILIKE '%product-drafts%'
       OR policy_expr NOT ILIKE '%foldername%' THEN
      RAISE EXCEPTION 'Storage policy % does not enforce launch partner, bucket, and supplier-folder restrictions', policy_row.policyname;
    END IF;
  END LOOP;

  SELECT count(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname = 'WISAL suppliers read own draft product images' AND cmd = 'SELECT'
    AND qual ILIKE '%product-drafts%' AND qual ILIKE '%foldername%'
    AND qual ILIKE '%auth.uid%' AND qual ILIKE '%admin%' AND qual ILIKE '%approved%'
    AND qual ILIKE '%marketplace_supplier%' AND qual ILIKE '%restaurant%'
    AND qual NOT ILIKE '%grocery%';
  IF policy_count <> 1 THEN
    RAISE EXCEPTION 'Draft-image SELECT policy is missing or not restricted to approved launch-partner owner/admin folders';
  END IF;

  SELECT count(*) INTO policy_count
  FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname IN (
      'WISAL approved suppliers upload own draft product images',
      'WISAL approved suppliers update own draft product images',
      'WISAL suppliers delete own draft product images'
    );
  IF policy_count <> 3 THEN
    RAISE EXCEPTION 'Expected all three hardened draft-image policies, found %', policy_count;
  END IF;

  SELECT pg_get_viewdef('public.wisal_storefront_products'::regclass, true) INTO storefront_definition;
  IF storefront_definition NOT ILIKE '%private.wisal_product_supplier_is_approved%'
     OR storefront_definition NOT ILIKE '%storefront_name%'
     OR storefront_definition NOT ILIKE '%customer_price%' THEN
    RAISE EXCEPTION 'Public storefront view does not enforce approved suppliers and complete customer-facing fields';
  END IF;
  IF storefront_definition ILIKE '%supplier_id%' THEN
    RAISE EXCEPTION 'Privacy-safe invoker storefront view references private supplier_id';
  END IF;

  IF to_regprocedure('public.wisal_supplier_is_approved(uuid)') IS NOT NULL
     OR to_regprocedure('public.wisal_product_supplier_is_approved(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'Exposed public approval RPC remains present';
  END IF;
  IF NOT has_schema_privilege('anon', 'private', 'USAGE')
     OR NOT has_schema_privilege('authenticated', 'private', 'USAGE')
     OR NOT has_function_privilege('anon', 'private.wisal_supplier_is_approved(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'private.wisal_supplier_is_approved(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('anon', 'private.wisal_product_supplier_is_approved(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'private.wisal_product_supplier_is_approved(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Private schema helper privileges are insufficient for storefront evaluation';
  END IF;

  RAISE NOTICE 'WISAL launch ACL assertions passed, including private approval helper isolation.';
END
$$;

BEGIN;
SET LOCAL ROLE anon;
SELECT * FROM public.wisal_storefront_products LIMIT 0;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT * FROM public.wisal_storefront_products LIMIT 0;
RESET ROLE;
COMMIT;
