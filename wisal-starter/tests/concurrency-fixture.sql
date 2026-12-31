create extension if not exists pgcrypto;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table auth.users (id uuid primary key);
create table public.profiles (id uuid primary key references auth.users(id), role text not null);
create table public.suppliers (id uuid primary key, user_id uuid, status text not null);
create table public.products (
  id uuid primary key, supplier_id uuid not null references public.suppliers(id),
  is_active boolean not null, customer_price numeric(12,2), stock integer not null,
  storefront_name text, name text not null
);
create table public.orders (
  id uuid primary key default gen_random_uuid(), customer_id uuid not null references auth.users(id),
  total_amount numeric(12,2) not null, status text not null, payment_status text not null,
  checkout_request_key text, delivery_address text, delivery_city text, delivery_district text,
  customer_phone text, items_subtotal numeric(12,2) not null default 0,
  delivery_amount numeric(12,2) not null default 0, tax_amount numeric(12,2) not null default 0,
  updated_at timestamptz not null default now(), stock_released_at timestamptz,
  reservation_expires_at timestamptz
);
create unique index orders_checkout_request_key_uidx on public.orders(checkout_request_key) where checkout_request_key is not null;
create table public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
  product_id uuid not null references public.products(id), supplier_id uuid not null references public.suppliers(id),
  quantity integer not null, unit_price numeric(12,2) not null,
  product_name_snapshot text, fulfillment_status text not null default 'pending'
);
create table public.order_status_history (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
  actor_user_id uuid references auth.users(id), actor_role text not null,
  from_status text, to_status text not null, note text, created_at timestamptz not null default now()
);
grant usage on schema public, auth to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant select on auth.users to service_role;
