-- Public visitors should see active categories only.
-- The remaining public SELECT policy already enforces is_active = true.
DROP POLICY IF EXISTS "Public can view categories" ON public.categories;
