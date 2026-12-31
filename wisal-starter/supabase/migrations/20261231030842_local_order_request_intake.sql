-- WISAL supervised local request intake. No order, payment, or dispatch is created.
create table if not exists public.local_order_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  request_type text not null check (request_type in ('restaurant', 'grocery', 'other')),
  request_description text not null check (char_length(trim(request_description)) between 3 and 1200),
  quantity text not null check (char_length(trim(quantity)) between 1 and 120),
  preferred_merchant text null check (preferred_merchant is null or char_length(preferred_merchant) <= 160),
  city text not null check (char_length(trim(city)) between 2 and 80),
  district text not null check (char_length(trim(district)) between 2 and 80),
  delivery_address text not null check (char_length(trim(delivery_address)) between 5 and 300),
  customer_phone text not null check (customer_phone ~ '^\\+?[0-9]{8,15}$'),
  status text not null default 'pending_review'
    check (status in ('pending_review','merchant_confirmation','quote_prepared','awaiting_customer_approval','cancelled','fulfilled')),
  admin_notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists local_order_requests_customer_created_idx
  on public.local_order_requests(customer_id, created_at desc);
create index if not exists local_order_requests_status_created_idx
  on public.local_order_requests(status, created_at desc);

alter table public.local_order_requests enable row level security;
revoke all on public.local_order_requests from anon;
revoke all on public.local_order_requests from authenticated;
grant select on public.local_order_requests to authenticated;
grant all on public.local_order_requests to service_role;

drop policy if exists "Customers can read own local order requests" on public.local_order_requests;
create policy "Customers can read own local order requests"
  on public.local_order_requests for select to authenticated
  using (customer_id = auth.uid());

drop policy if exists "WISAL admins can read local order requests" on public.local_order_requests;
create policy "WISAL admins can read local order requests"
  on public.local_order_requests for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  ));

comment on table public.local_order_requests is
  'Customer requests for items not yet in the published catalog; intake only, not a paid order or courier dispatch.';
