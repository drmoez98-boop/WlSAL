-- WISAL public storefront read access.
-- Fixes PostgREST "permission denied for table products" without exposing
-- supplier ownership fields or unpublished catalogue records to shoppers.

begin;

-- RLS and SQL privileges are separate controls. Grant only the columns used by
-- the public storefront, not supplier_id or internal operational fields.
alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select (
  id,
  name,
  description,
  price,
  stock,
  image_url,
  category_id,
  is_active,
  created_at
) on public.products to anon, authenticated;

drop policy if exists "Public can view active WISAL products" on public.products;
create policy "Public can view active WISAL products"
  on public.products
  for select
  to anon, authenticated
  using (is_active = true);

-- Category names are public catalogue metadata; writes remain admin/server only.
alter table public.categories enable row level security;
revoke all on public.categories from anon, authenticated;
grant select (id, name, is_active, created_at) on public.categories to anon, authenticated;

drop policy if exists "Public can view active WISAL categories" on public.categories;
create policy "Public can view active WISAL categories"
  on public.categories
  for select
  to anon, authenticated
  using (is_active = true);

commit;
