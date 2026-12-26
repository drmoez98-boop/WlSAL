-- WISAL supplier-cost settlement model.
-- Depends on PR #15 financial foundation and PR #19 checkout/webhook migrations.
-- Snapshots the agreed supplier supply price at order time and records the
-- supplier amount payable only after a verified successful payment.
-- This records a payable; it does NOT transfer funds or enable Paymob split payouts.

begin;

alter table public.order_items
  add column if not exists supplier_supply_price_snapshot numeric(12,2),
  add column if not exists shipping_cost_snapshot numeric(12,2) not null default 0,
  add column if not exists customs_cost_snapshot numeric(12,2) not null default 0,
  add column if not exists other_costs_snapshot numeric(12,2) not null default 0,
  add column if not exists wisal_margin_snapshot numeric(12,2) not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.order_items'::regclass
      and conname = 'order_items_supplier_cost_snapshots_nonnegative'
  ) then
    alter table public.order_items
      add constraint order_items_supplier_cost_snapshots_nonnegative
      check (
        (supplier_supply_price_snapshot is null or supplier_supply_price_snapshot > 0) and
        shipping_cost_snapshot >= 0 and customs_cost_snapshot >= 0 and
        other_costs_snapshot >= 0 and wisal_margin_snapshot >= 0
      );
  end if;
end
$$;

create or replace function public.wisal_snapshot_order_item_costs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product record;
begin
  select p.supplier_supply_price, p.shipping_cost, p.customs_cost,
         p.other_costs, p.wisal_margin, p.customer_price, p.supplier_id
    into v_product
  from public.products p
  where p.id = new.product_id and p.is_active = true
  for update;

  if not found or v_product.supplier_id is distinct from new.supplier_id
     or v_product.supplier_supply_price is null
     or v_product.customer_price is null
     or round(new.unit_price, 2) <> round(v_product.customer_price, 2) then
    raise exception 'Product pricing or supplier changed during order creation';
  end if;

  new.supplier_supply_price_snapshot := v_product.supplier_supply_price;
  new.shipping_cost_snapshot := coalesce(v_product.shipping_cost, 0);
  new.customs_cost_snapshot := coalesce(v_product.customs_cost, 0);
  new.other_costs_snapshot := coalesce(v_product.other_costs, 0);
  new.wisal_margin_snapshot := coalesce(v_product.wisal_margin, 0);
  return new;
end;
$$;

drop trigger if exists wisal_snapshot_order_item_costs on public.order_items;
create trigger wisal_snapshot_order_item_costs
before insert on public.order_items
for each row execute function public.wisal_snapshot_order_item_costs();

alter table public.supplier_payouts
  add column if not exists order_id uuid references public.orders(id) on delete restrict,
  add column if not exists payment_id uuid references public.payments(id) on delete restrict;

create unique index if not exists supplier_payouts_order_supplier_unique
  on public.supplier_payouts(order_id, supplier_id)
  where order_id is not null;

create index if not exists supplier_payouts_payment_id_idx
  on public.supplier_payouts(payment_id)
  where payment_id is not null;

create or replace function public.wisal_create_supplier_payables_after_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $
declare
  v_order_total numeric(12,2);
begin
  if old.status is distinct from 'succeeded' and new.status = 'succeeded' then
    -- Never mark a paid order without a complete, immutable supplier payable basis.
    if not exists (
      select 1 from public.order_items oi where oi.order_id = new.order_id
    ) or exists (
      select 1 from public.order_items oi
      where oi.order_id = new.order_id
        and (oi.supplier_id is null or oi.supplier_supply_price_snapshot is null
             or oi.supplier_supply_price_snapshot <= 0 or oi.quantity <= 0)
    ) then
      raise exception 'Cannot record supplier payable: order items lack valid supply-price snapshots';
    end if;

    -- Payment covers the complete customer order total, including any
    -- separately calculated delivery, tax, or platform-fee components.
    -- Supplier payables below remain based only on supplier supply-price snapshots.
    select o.total_amount into v_order_total
    from public.orders o
    where o.id = new.order_id;

    if v_order_total is null or round(new.amount, 2) <> round(v_order_total, 2) then
      raise exception 'Payment amount does not match the complete order total';
    end if;

    insert into public.supplier_payouts
      (supplier_id, order_id, payment_id, amount, currency, status, period_start, period_end)
    select
      oi.supplier_id,
      new.order_id,
      new.id,
      round(sum(oi.supplier_supply_price_snapshot * oi.quantity), 2),
      new.currency,
      'pending',
      current_date,
      current_date
    from public.order_items oi
    where oi.order_id = new.order_id
      and oi.supplier_supply_price_snapshot is not null
    group by oi.supplier_id
    on conflict (order_id, supplier_id) where order_id is not null do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists wisal_create_supplier_payables_after_payment on public.payments;
create trigger wisal_create_supplier_payables_after_payment
after update of status on public.payments
for each row execute function public.wisal_create_supplier_payables_after_payment();

revoke all on function public.wisal_snapshot_order_item_costs() from public, anon, authenticated;
revoke all on function public.wisal_create_supplier_payables_after_payment() from public, anon, authenticated;

commit;
