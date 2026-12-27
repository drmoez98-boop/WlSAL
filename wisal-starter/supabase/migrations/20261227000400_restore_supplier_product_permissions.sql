-- WISAL: restore least-privilege supplier product access after public storefront grants.
-- Public visitors can read the customer-safe catalogue columns only.
-- Authenticated suppliers may read their own supplier_id-scoped rows and insert
-- product drafts, while RLS continues to enforce approved-supplier ownership.

begin;

grant select (supplier_id) on public.products to authenticated;

grant insert (
  supplier_id,
  category_id,
  name,
  description,
  price,
  stock,
  image_url,
  is_active
) on public.products to authenticated;

commit;
