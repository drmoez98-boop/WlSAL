-- Secure WISAL product image storage.
-- Draft uploads are private and scoped to an approved supplier's folder.
-- Public product images are readable by customers but writable only by trusted server code
-- using the Supabase service role after administrative moderation.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'product-drafts',
    'product-drafts',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']::text[]
  ),
  (
    'product-images',
    'product-images',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']::text[]
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "WISAL suppliers read own draft product images" on storage.objects;
create policy "WISAL suppliers read own draft product images"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'product-drafts'
  and (
    exists (
      select 1
      from public.suppliers s
      where s.id::text = (storage.foldername(name))[1]
        and s.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
);

drop policy if exists "WISAL approved suppliers upload own draft product images" on storage.objects;
create policy "WISAL approved suppliers upload own draft product images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'product-drafts'
  and exists (
    select 1
    from public.suppliers s
    where s.id::text = (storage.foldername(name))[1]
      and s.user_id = (select auth.uid())
      and s.status = 'approved'
      and s.business_type in ('marketplace_supplier', 'restaurant', 'grocery')
  )
);

drop policy if exists "WISAL suppliers update own draft product images" on storage.objects;
create policy "WISAL suppliers update own draft product images"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'product-drafts'
  and (
    exists (
      select 1
      from public.suppliers s
      where s.id::text = (storage.foldername(name))[1]
        and s.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
)
with check (
  bucket_id = 'product-drafts'
  and (
    exists (
      select 1
      from public.suppliers s
      where s.id::text = (storage.foldername(name))[1]
        and s.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
);

drop policy if exists "WISAL suppliers delete own draft product images" on storage.objects;
create policy "WISAL suppliers delete own draft product images"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'product-drafts'
  and (
    exists (
      select 1
      from public.suppliers s
      where s.id::text = (storage.foldername(name))[1]
        and s.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
);

drop policy if exists "WISAL customers read published product images" on storage.objects;
create policy "WISAL customers read published product images"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'product-images');

-- Intentionally no browser INSERT, UPDATE, or DELETE policy for product-images.
-- Only trusted server-side moderation code may publish approved assets.
