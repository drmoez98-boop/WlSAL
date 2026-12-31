-- Immutable private cost basis snapshots for future supplier settlement and
-- WISAL margin allocation. This does not post supplier payables or enable payouts.
create table if not exists public.wisal_order_item_cost_snapshots (
  order_item_id uuid primary key references public.order_items(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  supplier_supply_price numeric(12,2) not null check (supplier_supply_price >= 0),
  shipping_cost numeric(12,2) not null check (shipping_cost >= 0),
  customs_cost numeric(12,2) not null check (customs_cost >= 0),
  other_costs numeric(12,2) not null check (other_costs >= 0),
  wisal_margin numeric(12,2) not null check (wisal_margin >= 0),
  customer_price numeric(12,2) not null check (customer_price > 0),
  currency text not null default 'SAR' check (currency = 'SAR'),
  created_at timestamptz not null default now(),
  snapshot_version integer not null default 1 check (snapshot_version = 1)
);

create index if not exists wisal_order_item_cost_snapshots_created_idx
  on public.wisal_order_item_cost_snapshots(created_at desc);

alter table public.wisal_order_item_cost_snapshots enable row level security;
revoke all on public.wisal_order_item_cost_snapshots from public, anon, authenticated;
grant all on public.wisal_order_item_cost_snapshots to service_role;

create or replace function public.wisal_reject_order_cost_snapshot_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Order cost snapshots are immutable';
end;
$$;
revoke all on function public.wisal_reject_order_cost_snapshot_mutation() from public, anon, authenticated;
drop trigger if exists wisal_order_cost_snapshots_immutable on public.wisal_order_item_cost_snapshots;
create trigger wisal_order_cost_snapshots_immutable
before update or delete on public.wisal_order_item_cost_snapshots
for each row execute function public.wisal_reject_order_cost_snapshot_mutation();

create or replace function public.wisal_create_order_atomic(
  p_customer_id uuid,
  p_request_key text,
  p_items jsonb,
  p_delivery_address text,
  p_delivery_city text,
  p_delivery_district text,
  p_customer_phone text
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_item_id uuid;
  v_item record;
  v_product public.products%rowtype;
  v_quantity integer;
  v_subtotal numeric(12,2) := 0;
  v_line_total numeric(12,2);
  v_count integer;
begin
  if p_customer_id is null or p_request_key is null
     or length(p_request_key) < 16 or length(p_request_key) > 128
     or p_items is null
     or length(trim(coalesce(p_delivery_address,''))) < 5
     or length(trim(coalesce(p_delivery_city,''))) < 2
     or length(trim(coalesce(p_delivery_district,''))) < 2
     or p_customer_phone is null
     or p_customer_phone !~ '^[+]?[0-9]{8,15}$' then
    raise exception 'Invalid order request' using errcode = '22023';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid order items' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 40 then
    raise exception 'Invalid order items' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.profiles pr
    where pr.id = p_customer_id and pr.role = 'customer'
  ) then
    raise exception 'Customer account is not authorized' using errcode = '42501';
  end if;

  select o.id into v_order_id
  from public.orders o
  where o.checkout_request_key = p_request_key
    and o.customer_id = p_customer_id;
  if v_order_id is not null then
    return v_order_id;
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    group by x.product_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate product lines are not allowed' using errcode = '22023';
  end if;

  select count(*) into v_count
  from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer);
  if v_count <> jsonb_array_length(p_items) or exists (
    select 1 from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    where x.product_id is null or x.quantity is null or x.quantity < 1 or x.quantity > 999
  ) then
    raise exception 'Invalid product or quantity' using errcode = '22023';
  end if;

  -- Lock all requested products in a deterministic order to prevent overselling.
  perform p.id
  from public.products p
  join jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    on x.product_id = p.id
  order by p.id
  for update of p;

  select count(*) into v_count
  from public.products p
  join jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    on x.product_id = p.id
  where p.is_active is true and p.customer_price is not null
    and p.supplier_id is not null
    and exists (select 1 from public.suppliers s where s.id=p.supplier_id and s.status='approved');
  if v_count <> jsonb_array_length(p_items) then
    raise exception 'One or more products are unavailable' using errcode = 'P0001';
  end if;

  for v_item in
    select x.product_id, x.quantity
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    order by x.product_id
  loop
    select * into v_product from public.products where id = v_item.product_id;
    if coalesce(v_product.stock,0) < v_item.quantity then
      raise exception 'Insufficient stock for product %', v_item.product_id using errcode = 'P0001';
    end if;
    v_line_total := round(v_product.customer_price * v_item.quantity, 2);
    v_subtotal := v_subtotal + v_line_total;
  end loop;

  if v_subtotal <= 0 then
    raise exception 'Order total must be positive' using errcode = '22023';
  end if;

  insert into public.orders (
    customer_id, total_amount, items_subtotal, delivery_amount, tax_amount,
    status, payment_status, checkout_request_key, delivery_address,
    delivery_city, delivery_district, customer_phone, updated_at, reservation_expires_at
  ) values (
    p_customer_id, v_subtotal, v_subtotal, 0, 0,
    'pending', 'unpaid', p_request_key, trim(p_delivery_address),
    trim(p_delivery_city), trim(p_delivery_district), trim(p_customer_phone), now(), now() + interval '30 minutes'
  ) returning id into v_order_id;

  for v_item in
    select x.product_id, x.quantity
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    order by x.product_id
  loop
    select * into v_product from public.products where id = v_item.product_id;
    update public.products
      set stock = stock - v_item.quantity
      where id = v_item.product_id and stock >= v_item.quantity;
    if not found then
      raise exception 'Stock changed while placing order' using errcode = 'P0001';
    end if;

    insert into public.order_items (
      order_id, product_id, supplier_id, quantity, unit_price,
      product_name_snapshot, fulfillment_status
    ) values (
      v_order_id, v_product.id, v_product.supplier_id, v_item.quantity,
      v_product.customer_price, coalesce(v_product.storefront_name,v_product.name), 'pending'
    ) returning id into v_order_item_id;

    -- Internal-only immutable cost basis captured at order creation.
    -- These values are never returned by customer/supplier order APIs.
    insert into public.wisal_order_item_cost_snapshots (
      order_item_id, order_id, supplier_id, product_id, quantity,
      supplier_supply_price, shipping_cost, customs_cost,
      other_costs, wisal_margin, customer_price, currency
    ) values (
      v_order_item_id, v_order_id, v_product.supplier_id, v_product.id, v_item.quantity,
      v_product.supplier_supply_price, v_product.shipping_cost,
      v_product.customs_cost, v_product.other_costs, v_product.wisal_margin,
      v_product.customer_price, 'SAR'
    );
  end loop;

  insert into public.order_status_history(order_id,actor_user_id,actor_role,from_status,to_status,note)
  values (v_order_id,p_customer_id,'customer',null,'pending','Order created; stock reserved atomically.');

  return v_order_id;
end;
$$;

revoke all on function public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text) from public,anon,authenticated;

revoke all on function public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text)
  to service_role;
