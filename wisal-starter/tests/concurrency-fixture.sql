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
  category_id uuid, storefront_description text, storefront_image_url text,
  created_at timestamptz not null default now(), description text, price numeric(12,2), image_url text,
  supplier_supply_price numeric(12,2) not null default 0,
  shipping_cost numeric(12,2) not null default 0,
  customs_cost numeric(12,2) not null default 0,
  other_costs numeric(12,2) not null default 0,
  wisal_margin numeric(12,2) not null default 0,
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

create table public.payment_intents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  customer_id uuid not null references auth.users(id),
  provider text not null default 'tap',
  environment text not null default 'sandbox',
  currency text not null default 'SAR',
  amount_minor bigint not null,
  idempotency_key text not null unique,
  provider_charge_id text unique,
  status text not null default 'pending',
  order_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  checkout_url text
);
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.payment_intents(id),
  provider text not null default 'tap',
  provider_event_id text not null,
  event_type text not null,
  payload_sha256 text not null,
  processed_at timestamptz,
  received_at timestamptz not null default now(),
  unique(provider, provider_event_id)
);
create table public.payment_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.payment_intents(id),
  entry_type text not null,
  direction text not null,
  amount_minor bigint not null,
  currency text not null default 'SAR',
  external_reference text not null
);
create table public.order_status_history (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
  actor_user_id uuid references auth.users(id), actor_role text not null,
  from_status text, to_status text not null, note text, created_at timestamptz not null default now()
);
grant usage on schema public, auth to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant select on auth.users to service_role;
grant select (supplier_id,name,description,price,image_url) on public.products to authenticated;
grant select (id,category_id,customer_price,stock,storefront_name,storefront_description,storefront_image_url,is_active,created_at) on public.products to authenticated;

create table public.order_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null
);
