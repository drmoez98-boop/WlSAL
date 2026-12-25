-- WISAL: explicitly promote the confirmed administrator account.
-- IMPORTANT: Review the email and account identity before running this file.
-- This changes the selected profile's authorization role to admin.
BEGIN;

DO $$
DECLARE
  affected_rows integer;
BEGIN
  UPDATE public.profiles AS p
  SET role = 'admin'
  FROM auth.users AS u
  WHERE p.id = u.id
    AND lower(u.email) = lower('wisalmarketplace@gmail.com');

  GET DIAGNOSTICS affected_rows = ROW_COUNT;

  IF affected_rows <> 1 THEN
    RAISE EXCEPTION
      'Expected exactly one matching WISAL admin profile, updated % rows. No promotion was committed.',
      affected_rows;
  END IF;
END $$;

COMMIT;
