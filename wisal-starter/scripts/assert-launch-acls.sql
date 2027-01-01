-- Executable assertions for the WISAL launch-scope security migrations.
-- Run only against the disposable local Supabase database after a clean migration replay.
DO $$
DECLARE
  col text;
  policy_row record;
  policy_count integer;
  policy_expr text;
BEGIN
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
  WHERE schemaname = 'public'
    AND tablename = 'suppliers'
    AND policyname = 'Users can insert own supplier record'
    AND cmd = 'INSERT'
    AND 'authenticated' = ANY(roles)
    AND with_check ILIKE '%marketplace_supplier%'
    AND with_check ILIKE '%restaurant%'
    AND with_check NOT ILIKE '%grocery%';
  IF policy_count <> 1 THEN
    RAISE EXCEPTION 'Supplier INSERT policy is missing or does not restrict launch types (found %)', policy_count;
  END IF;

  FOR policy_row IN
    SELECT policyname, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname IN (
        'WISAL approved suppliers upload own draft product images',
        'WISAL approved suppliers update own draft product images',
        'WISAL suppliers delete own draft product images'
      )
  LOOP
    IF policy_row.cmd = 'INSERT' THEN
      policy_expr := coalesce(policy_row.with_check, '');
    ELSIF policy_row.cmd = 'UPDATE' THEN
      policy_expr := coalesce(policy_row.qual, '') || ' ' || coalesce(policy_row.with_check, '');
    ELSE
      policy_expr := coalesce(policy_row.qual, '');
    END IF;

    IF policy_expr NOT ILIKE '%marketplace_supplier%'
       OR policy_expr NOT ILIKE '%restaurant%'
       OR policy_expr ILIKE '%grocery%'
       OR policy_expr NOT ILIKE '%product-drafts%'
       OR policy_expr NOT ILIKE '%foldername%' THEN
      RAISE EXCEPTION 'Storage policy % does not enforce launch partner, bucket, and supplier-folder restrictions', policy_row.policyname;
    END IF;
  END LOOP;

  -- The read policy must remain limited to the private draft bucket and
  -- the owning supplier folder (or the administrator role).
  SELECT count(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND policyname = 'WISAL suppliers read own draft product images'
    AND cmd = 'SELECT'
    AND qual ILIKE '%product-drafts%'
    AND qual ILIKE '%foldername%'
    AND qual ILIKE '%auth.uid%'
    AND qual ILIKE '%admin%';
  IF policy_count <> 1 THEN
    RAISE EXCEPTION 'Draft-image SELECT policy is missing or not owner/admin scoped';
  END IF;

  SELECT count(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND policyname IN (
      'WISAL approved suppliers upload own draft product images',
      'WISAL approved suppliers update own draft product images',
      'WISAL suppliers delete own draft product images'
    );
  IF policy_count <> 3 THEN
    RAISE EXCEPTION 'Expected all three hardened draft-image policies, found %', policy_count;
  END IF;

  RAISE NOTICE 'WISAL launch ACL assertions passed: raw product column grants, supplier INSERT RLS, and draft-image INSERT/UPDATE/DELETE policies.';
END
$$;
