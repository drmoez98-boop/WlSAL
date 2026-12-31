-- WISAL order lifecycle: atomic stock reservation and isolated order visibility.
-- Prepared on a review branch only; do not apply to production until reviewed.

alter table public.orders
  add column if not exists checkout_request_key text,
  add column if not exists delivery_address text,
  add column if not exists delivery_city text,
  add column if not exists delivery_district text,
  add column if not exists customer_phone text,
  add column if not exists items_subtotal numeric(12,2) not null default 0,
  add column if not exists delivery_amount numeric(12,2) not null default 0,
  add column if not exists tax_amount numeric(12,2) not null default 0,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists stock_released_at timestamptz,
  add column if not exists reservation_expires_at timestamptz;

create unique index if not exists orders_checkout_request_key_uidx
  on public.orders(checkout_request_key) where checkout_request_key is not null;

alter table public.order_items
  add column if not exists product_name_snapshot text,
  add column if not exists fulfillment_status text not null default 'pending'
    check (fulfillment_status in ('pending','accepted','preparing','ready','handed_to_courier','completed','cancelled'));

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_role text not null check (actor_role in ('customer','supplier','admin','system')),
  from_status text,
  to_status text not null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.order_status_history enable row level security;
revoke all on public.order_status_history from public, anon, authenticated;
grant all on public.order_status_history to service_role;

-- One server-only function owns the entire transaction: lock products, validate
-- current storefront prices and stock, decrement stock, then insert order + lines.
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
     or p_customer_phone !~ '^[+]?[0-9]{8,15} then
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
    );
  end loop;

  insert into public.order_status_history(order_id,actor_user_id,actor_role,from_status,to_status,note)
  values (v_order_id,p_customer_id,'customer',null,'pending','Order created; stock reserved atomically.');

  return v_order_id;
end;
$$;

revoke all on function public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text) from public,anon,authenticated;
grant execute on function public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text) to service_role;

-- Existing customer/admin/supplier order read policies and grants are defined by
-- the preceding payment/RLS migration in PR #114. Do not add duplicate
-- permissive policies here; the API additionally returns role-specific fields.

-- Restore reserved stock exactly once when an administrator cancels an unpaid order.
create or replace function public.wisal_release_order_stock_on_cancel()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_claimed uuid;
begin
  if old.status is distinct from new.status
     and new.status = 'cancelled'
     and new.payment_status <> 'paid'
     and new.stock_released_at is null then
    update public.orders
      set stock_released_at = now()
      where id = new.id and stock_released_at is null
      returning id into v_claimed;
    if v_claimed is not null then
      update public.products p
        set stock = coalesce(p.stock,0) + lines.quantity
        from (
          select oi.product_id, sum(oi.quantity)::integer as quantity
          from public.order_items oi
          where oi.order_id = new.id
          group by oi.product_id
        ) lines
        where p.id = lines.product_id;
      update public.order_items
        set fulfillment_status = 'cancelled'
        where order_id = new.id and fulfillment_status <> 'completed';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.wisal_release_order_stock_on_cancel() from public,anon,authenticated;
drop trigger if exists wisal_release_order_stock_on_cancel on public.orders;
create trigger wisal_release_order_stock_on_cancel
after update of status on public.orders
for each row execute function public.wisal_release_order_stock_on_cancel();


-- Expire unpaid reservations safely. The order trigger releases stock exactly once.
create or replace function public.wisal_expire_unpaid_orders(p_limit integer default 100)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order record;
  v_count integer := 0;
begin
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'Invalid expiry batch size' using errcode = '22023';
  end if;

  for v_order in
    select o.id
    from public.orders o
    where o.status = 'pending'
      and o.payment_status = 'unpaid'
      and o.reservation_expires_at <= now()
      and o.stock_released_at is null
    order by o.reservation_expires_at, o.id
    for update skip locked
    limit p_limit
  loop
    update public.orders
      set status = 'cancelled', updated_at = now()
      where id = v_order.id
        and status = 'pending'
        and payment_status = 'unpaid'
        and stock_released_at is null;
    if found then
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;
revoke all on function public.wisal_expire_unpaid_orders(integer) from public, anon, authenticated;
grant execute on function public.wisal_expire_unpaid_orders(integer) to service_role;
 then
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
    );
  end loop;

  insert into public.order_status_history(order_id,actor_user_id,actor_role,from_status,to_status,note)
  values (v_order_id,p_customer_id,'customer',null,'pending','Order created; stock reserved atomically.');

  return v_order_id;
end;
$$;

revoke all on function public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text) from public,anon,authenticated;
grant execute on function public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text) to service_role;

-- Existing customer/admin/supplier order read policies and grants are defined by
-- the preceding payment/RLS migration in PR #114. Do not add duplicate
-- permissive policies here; the API additionally returns role-specific fields.

-- Restore reserved stock exactly once when an administrator cancels an unpaid order.
create or replace function public.wisal_release_order_stock_on_cancel()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_claimed uuid;
begin
  if old.status is distinct from new.status
     and new.status = 'cancelled'
     and new.payment_status <> 'paid'
     and new.stock_released_at is null then
    update public.orders
      set stock_released_at = now()
      where id = new.id and stock_released_at is null
      returning id into v_claimed;
    if v_claimed is not null then
      update public.products p
        set stock = coalesce(p.stock,0) + lines.quantity
        from (
          select oi.product_id, sum(oi.quantity)::integer as quantity
          from public.order_items oi
          where oi.order_id = new.id
          group by oi.product_id
        ) lines
        where p.id = lines.product_id;
      update public.order_items
        set fulfillment_status = 'cancelled'
        where order_id = new.id and fulfillment_status <> 'completed';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.wisal_release_order_stock_on_cancel() from public,anon,authenticated;
drop trigger if exists wisal_release_order_stock_on_cancel on public.orders;
create trigger wisal_release_order_stock_on_cancel
after update of status on public.orders
for each row execute function public.wisal_release_order_stock_on_cancel();


-- Expire unpaid reservations safely. The order trigger releases stock exactly once.
create or replace function public.wisal_expire_unpaid_orders(p_limit integer default 100)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order record;
  v_count integer := 0;
begin
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'Invalid expiry batch size' using errcode = '22023';
  end if;

  for v_order in
    select o.id
    from public.orders o
    where o.status = 'pending'
      and o.payment_status = 'unpaid'
      and o.reservation_expires_at <= now()
      and o.stock_released_at is null
    order by o.reservation_expires_at, o.id
    for update skip locked
    limit p_limit
  loop
    update public.orders
      set status = 'cancelled', updated_at = now()
      where id = v_order.id
        and status = 'pending'
        and payment_status = 'unpaid'
        and stock_released_at is null;
    if found then
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;
revoke all on function public.wisal_expire_unpaid_orders(integer) from public, anon, authenticated;
grant execute on function public.wisal_expire_unpaid_orders(integer) to service_role;
