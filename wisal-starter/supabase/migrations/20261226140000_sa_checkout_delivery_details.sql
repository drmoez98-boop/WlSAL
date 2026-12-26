-- WISAL: capture Saudi delivery details with the pending order.
-- Depends on the financial, checkout/webhook, and supplier-cost settlement migrations.
-- Address data is stored on the order and remains protected by existing order RLS.

begin;

alter table public.orders
  add column if not exists recipient_name text,
  add column if not exists recipient_phone text,
  add column if not exists shipping_country text,
  add column if not exists shipping_city text,
  add column if not exists shipping_district text,
  add column if not exists shipping_address_line1 text,
  add column if not exists shipping_address_line2 text,
  add column if not exists shipping_postal_code text,
  add column if not exists delivery_notes text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_sa_delivery_details_valid'
  ) then
    alter table public.orders
      add constraint orders_sa_delivery_details_valid
      check (
        (shipping_country is null or shipping_country = 'SA') and
        (recipient_name is null or length(trim(recipient_name)) between 2 and 100) and
        (recipient_phone is null or recipient_phone ~ '^\+?[0-9]{8,15}$') and
        (shipping_city is null or length(trim(shipping_city)) between 2 and 80) and
        (shipping_district is null or length(trim(shipping_district)) between 2 and 80) and
        (shipping_address_line1 is null or length(trim(shipping_address_line1)) between 5 and 240) and
        (shipping_address_line2 is null or length(trim(shipping_address_line2)) <= 240) and
        (shipping_postal_code is null or shipping_postal_code ~ '^[0-9]{5}$') and
        (delivery_notes is null or length(trim(delivery_notes)) <= 500)
      ) not valid;
  end if;
end
$$;

-- Replace the service-role-only RPC with a version that persists delivery details.
drop function if exists public.wisal_create_pending_order(uuid, jsonb, text, text);

create or replace function public.wisal_create_pending_order(
  p_customer_id uuid,
  p_items jsonb,
  p_currency text,
  p_idempotency_key text,
  p_shipping_details jsonb
) returns table(order_id uuid, total_amount numeric, payment_id uuid, reused boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_payment_id uuid;
  v_total numeric(12,2) := 0;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_price numeric(12,2);
  v_stock integer;
  v_supplier_id uuid;
  v_count integer := 0;
  v_recipient_name text;
  v_recipient_phone text;
  v_city text;
  v_district text;
  v_address1 text;
  v_address2 text;
  v_postal text;
  v_notes text;
begin
  if p_customer_id is null or p_currency <> 'SAR'
     or p_idempotency_key is null
     or length(p_idempotency_key) < 16 or length(p_idempotency_key) > 128
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > 50
     or jsonb_typeof(p_shipping_details) <> 'object' then
    raise exception 'Invalid checkout request';
  end if;

  v_recipient_name := trim(coalesce(p_shipping_details ->> 'recipient_name', ''));
  v_recipient_phone := trim(coalesce(p_shipping_details ->> 'recipient_phone', ''));
  v_city := trim(coalesce(p_shipping_details ->> 'city', ''));
  v_district := trim(coalesce(p_shipping_details ->> 'district', ''));
  v_address1 := trim(coalesce(p_shipping_details ->> 'address_line1', ''));
  v_address2 := nullif(trim(coalesce(p_shipping_details ->> 'address_line2', '')), '');
  v_postal := trim(coalesce(p_shipping_details ->> 'postal_code', ''));
  v_notes := nullif(trim(coalesce(p_shipping_details ->> 'delivery_notes', '')), '');

  if length(v_recipient_name) not between 2 and 100
     or v_recipient_phone !~ '^\+?[0-9]{8,15}$'
     or length(v_city) not between 2 and 80
     or length(v_district) not between 2 and 80
     or length(v_address1) not between 5 and 240
     or v_postal !~ '^[0-9]{5}$'
     or (v_address2 is not null and length(v_address2) > 240)
     or (v_notes is not null and length(v_notes) > 500) then
    raise exception 'Invalid Saudi delivery details';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_customer_id::text || ':' || p_idempotency_key, 0));

  select o.id, o.total_amount, pay.id
    into v_order_id, v_total, v_payment_id
  from public.payments pay
  join public.orders o on o.id = pay.order_id
  where o.customer_id = p_customer_id
    and pay.provider = 'paymob'
    and pay.metadata ->> 'client_reference' = p_idempotency_key
  limit 1;
  if found then
    return query select v_order_id, v_total, v_payment_id, true;
    return;
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_items) as e(value)
    group by (value ->> 'product_id')
    having count(*) > 1
  ) then
    raise exception 'Duplicate product lines are not allowed';
  end if;

  for v_item in
    select value from jsonb_array_elements(p_items)
    order by (value ->> 'product_id')
  loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity is null or v_quantity < 1 or v_quantity > 20 then
      raise exception 'Invalid product quantity';
    end if;

    select p.customer_price, p.stock, p.supplier_id
      into v_price, v_stock, v_supplier_id
    from public.products p
    where p.id = v_product_id and p.is_active = true
      and p.customer_price is not null
    for update;

    if not found or v_price is null or v_price <= 0
       or v_stock is null or v_stock < v_quantity
       or v_supplier_id is null then
      raise exception 'Product unavailable or insufficient stock: %', v_product_id;
    end if;

    v_total := v_total + (v_price * v_quantity);
    v_count := v_count + 1;
  end loop;

  if v_count = 0 or v_total <= 0 then
    raise exception 'Order total must be positive';
  end if;
  v_total := round(v_total, 2);

  insert into public.orders(
    customer_id, total_amount, status, subtotal_amount, shipping_amount, tax_amount,
    currency, payment_status, refunded_amount, recipient_name, recipient_phone,
    shipping_country, shipping_city, shipping_district, shipping_address_line1,
    shipping_address_line2, shipping_postal_code, delivery_notes
  )
  values (
    p_customer_id, v_total, 'pending', v_total, 0, 0, p_currency, 'pending', 0,
    v_recipient_name, v_recipient_phone, 'SA', v_city, v_district, v_address1,
    v_address2, v_postal, v_notes
  )
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;

    select p.customer_price, p.supplier_id
      into v_price, v_supplier_id
    from public.products p where p.id = v_product_id;

    insert into public.order_items(order_id, product_id, supplier_id, quantity, unit_price)
    values (v_order_id, v_product_id, v_supplier_id, v_quantity, v_price);

    update public.products set stock = stock - v_quantity
    where id = v_product_id and stock >= v_quantity;
    if not found then raise exception 'Stock changed during checkout'; end if;
  end loop;

  insert into public.payments(order_id, provider, amount, currency, status, metadata)
  values (v_order_id, 'paymob', v_total, p_currency, 'pending',
    jsonb_build_object('client_reference', p_idempotency_key))
  returning id into v_payment_id;

  return query select v_order_id, v_total, v_payment_id, false;
end;
$$;

revoke all on function public.wisal_create_pending_order(uuid,jsonb,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.wisal_create_pending_order(uuid,jsonb,text,text,jsonb) to service_role;

commit;
