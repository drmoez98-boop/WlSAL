-- Atomic admin order status transition and audit-history insertion.
-- Server-only; applying this migration does not enable order intake or payments.

create or replace function public.wisal_admin_update_order_status_atomic(
  p_order_id uuid,
  p_actor_user_id uuid,
  p_next_status text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_updated public.orders%rowtype;
begin
  if p_order_id is null or p_actor_user_id is null
     or p_next_status is null
     or p_next_status not in ('confirmed','shipped','delivered','cancelled')
     or length(coalesce(p_note,'')) > 500 then
    raise exception 'Invalid order status update request' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_actor_user_id and role = 'admin'
  ) then
    raise exception 'Administrator authorization required' using errcode = '42501';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if not (
    (v_order.status = 'pending' and p_next_status in ('confirmed','cancelled'))
    or (v_order.status = 'confirmed' and p_next_status in ('shipped','cancelled'))
    or (v_order.status = 'shipped' and p_next_status = 'delivered')
  ) then
    raise exception 'Order status transition is not allowed' using errcode = 'P0001';
  end if;

  if p_next_status <> 'cancelled' and v_order.payment_status is distinct from 'paid' then
    raise exception 'Order cannot advance before payment is confirmed' using errcode = 'P0001';
  end if;

  if p_next_status = 'cancelled' and v_order.payment_status is not distinct from 'paid' then
    raise exception 'Paid order cancellation requires the approved refund workflow' using errcode = 'P0001';
  end if;

  if p_next_status in ('shipped','delivered') then
    -- Serialize supplier fulfillment updates against the admin readiness check.
    perform id
    from public.order_items
    where order_id = p_order_id
    order by id
    for update;
    if not exists (select 1 from public.order_items where order_id = p_order_id) then
      raise exception 'Order has no fulfillment lines' using errcode = 'P0001';
    end if;

    if p_next_status = 'shipped' and exists (
      select 1 from public.order_items
      where order_id = p_order_id
        and fulfillment_status not in ('handed_to_courier','completed')
    ) then
      raise exception 'All order lines must be handed to the courier before shipping' using errcode = 'P0001';
    end if;

    if p_next_status = 'delivered' and exists (
      select 1 from public.order_items
      where order_id = p_order_id and fulfillment_status <> 'completed'
    ) then
      raise exception 'All order lines must be completed before delivery closure' using errcode = 'P0001';
    end if;
  end if;

  update public.orders
  set status = p_next_status, updated_at = now()
  where id = p_order_id
  returning * into v_updated;

  -- This insert shares the same transaction as the order update. Any failure
  -- aborts both operations, preserving an accurate and complete audit trail.
  insert into public.order_status_history(
    order_id, actor_user_id, actor_role, from_status, to_status, note
  ) values (
    p_order_id, p_actor_user_id, 'admin', v_order.status,
    p_next_status, nullif(trim(coalesce(p_note,'')),'')
  );

  return jsonb_build_object(
    'id', v_updated.id,
    'status', v_updated.status,
    'payment_status', v_updated.payment_status
  );
end;
$$;

revoke all on function public.wisal_admin_update_order_status_atomic(uuid,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.wisal_admin_update_order_status_atomic(uuid,uuid,text,text)
  to service_role;


-- Supplier fulfillment transitions also receive an immutable, private audit trail.
create table if not exists public.order_item_fulfillment_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  order_item_id uuid not null references public.order_items(id) on delete restrict,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  from_status text not null check (from_status in ('pending','accepted','preparing','ready','handed_to_courier','completed','cancelled')),
  to_status text not null check (to_status in ('pending','accepted','preparing','ready','handed_to_courier','completed','cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists order_item_fulfillment_history_item_created_idx
  on public.order_item_fulfillment_history(order_item_id, created_at desc);

create or replace function public.wisal_reject_order_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $audit$
begin
  raise exception 'WISAL order audit history is immutable';
end;
$audit$;

revoke all on function public.wisal_reject_order_audit_mutation() from public, anon, authenticated;

drop trigger if exists wisal_order_status_history_immutable on public.order_status_history;
create trigger wisal_order_status_history_immutable
before update or delete on public.order_status_history
for each row execute function public.wisal_reject_order_audit_mutation();

drop trigger if exists wisal_order_item_fulfillment_history_immutable on public.order_item_fulfillment_history;
create trigger wisal_order_item_fulfillment_history_immutable
before update or delete on public.order_item_fulfillment_history
for each row execute function public.wisal_reject_order_audit_mutation();

alter table public.order_item_fulfillment_history enable row level security;
revoke all on public.order_item_fulfillment_history from public, anon, authenticated;
grant all on public.order_item_fulfillment_history to service_role;

create or replace function public.wisal_supplier_update_fulfillment_atomic(
  p_order_item_id uuid,
  p_supplier_user_id uuid,
  p_next_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_payment_status text;
  v_supplier_id uuid;
  v_line public.order_items%rowtype;
begin
  if p_order_item_id is null or p_supplier_user_id is null
     or p_next_status is null
     or p_next_status not in ('accepted','preparing','ready','handed_to_courier','completed') then
    raise exception 'Invalid supplier fulfillment request' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_supplier_user_id and role = 'supplier'
  ) then
    raise exception 'Supplier account required' using errcode = '42501';
  end if;

  select id into v_supplier_id
  from public.suppliers
  where user_id = p_supplier_user_id and status = 'approved';
  if not found then
    raise exception 'Approved supplier account required' using errcode = '42501';
  end if;

  select order_id into v_order_id
  from public.order_items
  where id = p_order_item_id;
  if not found then
    raise exception 'Order line not found' using errcode = 'P0002';
  end if;

  -- Lock order before line, matching the admin transition lock order.
  select payment_status into v_payment_status
  from public.orders
  where id = v_order_id
  for share;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_payment_status is distinct from 'paid' then
    raise exception 'Supplier fulfillment cannot start before payment' using errcode = 'P0001';
  end if;

  select * into v_line
  from public.order_items
  where id = p_order_item_id
    and order_id = v_order_id
    and supplier_id = v_supplier_id
  for update;
  if not found then
    raise exception 'Order line is not owned by this supplier' using errcode = '42501';
  end if;

  if not (
    (v_line.fulfillment_status = 'pending' and p_next_status = 'accepted')
    or (v_line.fulfillment_status = 'accepted' and p_next_status = 'preparing')
    or (v_line.fulfillment_status = 'preparing' and p_next_status = 'ready')
    or (v_line.fulfillment_status = 'ready' and p_next_status = 'handed_to_courier')
    or (v_line.fulfillment_status = 'handed_to_courier' and p_next_status = 'completed')
  ) then
    raise exception 'Supplier fulfillment transition is not allowed' using errcode = 'P0001';
  end if;

  insert into public.order_item_fulfillment_history(
    order_id, order_item_id, supplier_id, actor_user_id, from_status, to_status
  ) values (
    v_order_id, p_order_item_id, v_supplier_id, p_supplier_user_id,
    v_line.fulfillment_status, p_next_status
  );

  update public.order_items
  set fulfillment_status = p_next_status
  where id = p_order_item_id
  returning * into v_line;

  return jsonb_build_object('id', v_line.id, 'fulfillment_status', v_line.fulfillment_status);
end;
$$;

revoke all on function public.wisal_supplier_update_fulfillment_atomic(uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function public.wisal_supplier_update_fulfillment_atomic(uuid,uuid,text)
  to service_role;
