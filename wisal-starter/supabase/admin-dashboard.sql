-- WISAL admin dashboard setup
-- Run this first, before the private supplier-pricing migration.
-- Promotes only the confirmed WISAL administration account and grants
-- the minimum RLS policies required to review supplier applications.
DO $$
DECLARE
  admin_user_id uuid;
BEGIN
  SELECT id INTO admin_user_id
  FROM auth.users
  WHERE lower(email) = lower('wisalmarketplace@gmail.com')
    AND email_confirmed_at IS NOT NULL
  LIMIT 1;

  IF admin_user_id IS NULL THEN
    RAISE EXCEPTION 'Confirmed WISAL admin account was not found in Supabase Auth; verify the email before running this script';
  END IF;

  UPDATE public.profiles
  SET role = 'admin'
  WHERE id = admin_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'WISAL admin profile was not found; create/repair the profile before promotion';
  END IF;
END $$;

DROP POLICY IF EXISTS "Admins can view all suppliers" ON public.suppliers;
CREATE POLICY "Admins can view all suppliers"
ON public.suppliers FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

DROP POLICY IF EXISTS "Admins can update suppliers" ON public.suppliers;
CREATE POLICY "Admins can update suppliers"
ON public.suppliers FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- Product review is SELECT-only in the table. Price changes and publication
-- must go through the admin-checked SECURITY DEFINER RPC functions.
-- Do not grant direct UPDATE on products to authenticated users.
