-- WISAL financial foundation
-- Safe, additive migration. Review before applying to the production Supabase project.
-- Existing orders and commission rows are not recalculated or rewritten.
-- No commission rate is selected or assumed. Legacy commission values remain as stored.
-- Browser clients receive no write policies for financial records.
-- Real payment/refund/payout writes require trusted server-side workflows and a licensed payment partner where applicable.

begin;

-- 1) Extend orders without guessing historical shipping, tax, currency, or payment data.
alter table public.orders
  add column if not exists subtotal_amount numeric(12,2),
  add column if not exists shipping_amount numeric(12,2),
  add column if not exists tax_amount numeric(12,2),
  add column if not exists currency text,
  add column if not exists payment_status text,
  add column if not exists payment_method text,
  add column if not exists payment_reference text,
  add column if not exists paid_at timestamptz,
  add column if not exists refunded_amount numeric(12,2);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_financial_amounts_nonnegative'
  ) then
    alter table public.orders
      add constraint orders_financial_amounts_nonnegative
      check (
        (subtotal_amount is null or subtotal_amount >= 0) and
        (shipping_amount is null or shipping_amount >= 0) and
        (tax_amount is null or tax_amount >= 0) and
        (refunded_amount is null or refunded_amount >= 0)
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_payment_status_valid'
  ) then
    alter table public.orders
      add constraint orders_payment_status_valid
      check (
        payment_status is null or payment_status in
        ('unpaid', 'pending', 'paid', 'failed', 'partially_refunded', 'refunded')
      );
  end if;
end
$$;

-- 2) Remove legacy commission defaults without changing existing row values.
alter table public.commissions
  alter column commission_rate drop default,
  alter column commission_rate drop not null,
  alter column commission_amount drop default,
  alter column commission_amount drop not null,
  add column if not exists status text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.commissions'::regclass
      and conname = 'commissions_status_valid'
  ) then
    alter table public.commissions
      add constraint commissions_status_valid
      check (status is null or status in ('pending', 'approved', 'payable', 'paid', 'reversed'));
  end if;
end
$$;

-- 3) Payment attempts/results. No browser-client write policies are created.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  provider text not null,
  provider_transaction_id text,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null,
  status text not null default 'pending'
    check (status in ('pending', 'succeeded', 'failed', 'cancelled')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists payments_provider_transaction_unique
  on public.payments(provider, provider_transaction_id)
  where provider_transaction_id is not null;

create index if not exists payments_order_id_created_at_idx
  on public.payments(order_id, created_at desc);

-- 4) Refund records are separate from order status and payment attempts.
create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  payment_id uuid references public.payments(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null,
  reason text,
  status text not null default 'pending'
    check (status in ('pending', 'succeeded', 'failed', 'cancelled')),
  provider_reference text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists refunds_order_id_created_at_idx
  on public.refunds(order_id, created_at desc);

-- 5) Supplier settlement records only; this table does not move funds.
create table if not exists public.supplier_payouts (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'processing', 'paid', 'failed', 'cancelled')),
  period_start date,
  period_end date,
  payout_reference text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  constraint supplier_payout_period_valid
    check (period_start is null or period_end is null or period_end >= period_start)
);

create index if not exists supplier_payouts_supplier_created_at_idx
  on public.supplier_payouts(supplier_id, created_at desc);

-- 6) Audit trail for trusted backend financial actions.
create table if not exists public.financial_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists financial_audit_log_created_at_idx
  on public.financial_audit_log(created_at desc);

-- 7) Enable RLS. Existing unrelated policies are not dropped or modified.
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.commissions enable row level security;
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
alter table public.supplier_payouts enable row level security;
alter table public.financial_audit_log enable row level security;

-- Orders: customers see their own orders; admins see all orders.
drop policy if exists "Customers can view own orders" on public.orders;
create policy "Customers can view own orders"
on public.orders for select to authenticated
using (customer_id = auth.uid());

drop policy if exists "Admins can view all orders" on public.orders;
create policy "Admins can view all orders"
on public.orders for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

-- Order items: customer through their order; supplier through their own supplier record; admins see all.
drop policy if exists "Customers can view own order items" on public.order_items;
create policy "Customers can view own order items"
on public.order_items for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.customer_id = auth.uid()
  )
);

drop policy if exists "Suppliers can view own order items" on public.order_items;
create policy "Suppliers can view own order items"
on public.order_items for select to authenticated
using (
  exists (
    select 1 from public.suppliers s
    where s.id = order_items.supplier_id and s.user_id = auth.uid()
  )
);

drop policy if exists "Admins can view all order items" on public.order_items;
create policy "Admins can view all order items"
on public.order_items for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

-- Commission details are admin-readable only.
drop policy if exists "Admins can view all commissions" on public.commissions;
create policy "Admins can view all commissions"
on public.commissions for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

-- Financial records and audit trail are admin-readable; suppliers see only their payout rows.
drop policy if exists "Admins can view all payments" on public.payments;
create policy "Admins can view all payments"
on public.payments for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "Admins can view all refunds" on public.refunds;
create policy "Admins can view all refunds"
on public.refunds for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "Admins can view all supplier payouts" on public.supplier_payouts;
create policy "Admins can view all supplier payouts"
on public.supplier_payouts for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "Suppliers can view own payouts" on public.supplier_payouts;
create policy "Suppliers can view own payouts"
on public.supplier_payouts for select to authenticated
using (
  exists (
    select 1 from public.suppliers s
    where s.id = supplier_payouts.supplier_id and s.user_id = auth.uid()
  )
);

drop policy if exists "Admins can view financial audit log" on public.financial_audit_log;
create policy "Admins can view financial audit log"
on public.financial_audit_log for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

-- No client INSERT/UPDATE/DELETE policies on commissions or financial tables.
-- Trusted server-side payment and admin workflows must be implemented separately.

-- Make the read policies usable by authenticated clients.
-- RLS still limits rows to the customer, supplier, or administrator policies above.
-- No INSERT, UPDATE, or DELETE privileges are granted here.
GRANT SELECT ON public.orders,
  public.order_items,
  public.commissions,
  public.payments,
  public.refunds,
  public.supplier_payouts,
  public.financial_audit_log
TO authenticated;

commit;
