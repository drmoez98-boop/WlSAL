-- Reconstructed WISAL core schema baseline for clean Supabase migration replay.
-- Derived from read-only production schema inventory on 2027-01-01.
-- Legacy commission compatibility is created ONLY on a genuinely empty schema,
-- then removed by the immediately following historical removal migration.
-- Existing production categories/commission history are never recreated here.
--
-- This migration is additive and idempotent against the observed live schema.
-- Review the complete ordered migration chain before any production deployment.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer'
    check (role in ('customer', 'supplier', 'admin')),
  created_at timestamptz default now()
);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id),
  store_name text not null,
  description text,
  phone text,
  status text default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz default now()
);

-- The legacy commission objects existed in the original blank-install schema.
-- Production already ran the removal migration, so do not recreate them there.
do $baseline$
begin
  if to_regclass('public.categories') is null then
    create table public.categories (
      id uuid primary key default gen_random_uuid(),
      name text not null,
      commission_rate numeric(5,2) default 0,
      created_at timestamptz default now(),
      is_active boolean not null default true
    );
    create table public.commissions (
      id uuid primary key default gen_random_uuid(),
      commission_rate numeric(5,2) not null default 0
    );
  end if;
end
$baseline$;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references public.suppliers(id),
  category_id uuid references public.categories(id),
  name text not null,
  description text,
  price numeric(12,2) not null check (price >= 0),
  stock integer default 0 check (stock >= 0),
  image_url text,
  is_active boolean default false,
  created_at timestamptz default now(),
  supplier_supply_price numeric(12,2) not null
    check (supplier_supply_price > 0),
  shipping_cost numeric(12,2) not null default 0,
  customs_cost numeric(12,2) not null default 0,
  other_costs numeric(12,2) not null default 0,
  wisal_margin numeric(12,2) not null default 0,
  customer_price numeric(12,2)
    check (customer_price is null or customer_price > 0),
  storefront_name text,
  storefront_description text,
  storefront_image_url text,
  constraint products_internal_costs_nonnegative
    check (shipping_cost >= 0 and customs_cost >= 0
      and other_costs >= 0 and wisal_margin >= 0)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.profiles(id),
  total_amount numeric(12,2) not null default 0,
  status text default 'pending'
    check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  created_at timestamptz default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id),
  product_id uuid references public.products(id),
  supplier_id uuid references public.suppliers(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;
alter table public.suppliers enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- The live storefront view predates the recorded migration history. Create it
-- only when absent so an existing production view keeps its verified options.
do $baseline$
begin
  if to_regclass('public.wisal_storefront_products') is null then
    execute $view$
      create view public.wisal_storefront_products
      with (security_barrier = true)
      as
      select
        id,
        category_id,
        storefront_name as name,
        storefront_description as description,
        customer_price as price,
        stock,
        storefront_image_url as image_url,
        created_at
      from public.products
      where is_active = true and customer_price is not null
    $view$;
  end if;
end
$baseline$;

grant select on public.wisal_storefront_products to anon, authenticated;

do $baseline$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'categories'
      and policyname = 'Public can view active WISAL categories'
  ) then
    execute $policy$
      create policy "Public can view active WISAL categories"
      on public.categories for select to anon, authenticated
      using (is_active = true)
    $policy$;
  end if;
end
$baseline$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.profiles (id, role)
  values (new.id, 'customer')
  on conflict (id) do nothing;
  return new;
end;
$function$;

do $baseline$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'on_auth_user_created'
      and tgrelid = 'auth.users'::regclass
      and not tgisinternal
  ) then
    execute $trigger$
      create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user()
    $trigger$;
  end if;
end
$baseline$;

create or replace function public.wisal_admin_save_product(
  p_product_id uuid,
  p_shipping_cost numeric,
  p_customs_cost numeric,
  p_other_costs numeric,
  p_wisal_margin numeric,
  p_storefront_name text,
  p_storefront_description text,
  p_storefront_image_url text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  if p_shipping_cost is null or p_customs_cost is null
     or p_other_costs is null or p_wisal_margin is null
     or p_shipping_cost < 0 or p_customs_cost < 0
     or p_other_costs < 0 or p_wisal_margin < 0
     or p_storefront_name is null or btrim(p_storefront_name) = '' then
    raise exception 'invalid pricing or storefront fields' using errcode = '22023';
  end if;
  update public.products
  set shipping_cost = p_shipping_cost,
      customs_cost = p_customs_cost,
      other_costs = p_other_costs,
      wisal_margin = p_wisal_margin,
      customer_price = round(
        supplier_supply_price + p_shipping_cost + p_customs_cost
        + p_other_costs + p_wisal_margin, 2
      ),
      storefront_name = btrim(p_storefront_name),
      storefront_description = nullif(btrim(p_storefront_description), ''),
      storefront_image_url = nullif(btrim(p_storefront_image_url), '')
  where id = p_product_id;
  if not found then raise exception 'product not found' using errcode = 'P0002'; end if;
end;
$function$;

create or replace function public.wisal_admin_set_product_active(
  p_product_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  if p_is_active is null then
    raise exception 'invalid active flag' using errcode = '22023';
  end if;
  if p_is_active and not exists (
    select 1 from public.products
    where id = p_product_id and customer_price is not null
  ) then
    raise exception 'set customer price before publishing';
  end if;
  update public.products set is_active = p_is_active where id = p_product_id;
  if not found then raise exception 'product not found' using errcode = 'P0002'; end if;
end;
$function$;
