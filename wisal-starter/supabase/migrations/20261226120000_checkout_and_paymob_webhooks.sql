-- WISAL checkout and verified Paymob webhook persistence.
-- Prerequisite: 20261225090000_financial_foundation.sql must be applied first.
-- This migration adds server-only RPCs. It does not activate live payments.

begin;

create or replace function public.wisal_create_pending_order(
  p_customer_id uuid,
  p_items jsonb,
  p_currency text,
  p_idempotency_key text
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
begin
  if p_customer_id is null or p_currency <> 'SAR'
     or p_idempotency_key is null
     or length(p_idempotency_key) < 16 or length(p_idempotency_key) > 128
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > 50 then
    raise exception 'Invalid checkout request';
  end if;

  -- Serialize retries for the same customer/idempotency key.
  perform pg_advisory_xact_lock(hashtextextended(p_customer_id::text || ':' || p_idempotency_key, 0));

  -- Return the original order for safe client retries.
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
    select 1
    from jsonb_array_elements(p_items) as e(value)
    group by (value ->> 'product_id')
    having count(*) > 1
  ) then
    raise exception 'Duplicate product lines are not allowed';
  end if;

  -- Lock each requested product while checking the approved public price and stock.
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

  insert into public.orders(customer_id, total_amount, status, subtotal_amount,
    shipping_amount, tax_amount, currency, payment_status, refunded_amount)
  values (p_customer_id, v_total, 'pending', v_total, 0, 0, p_currency, 'pending', 0)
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

create or replace function public.wisal_fail_checkout(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $fail$
declare
  v_order_id uuid;
  v_item record;
begin
  select pay.order_id into v_order_id
  from public.payments pay
  where pay.id = p_payment_id and pay.status = 'pending'
  for update;
  if not found then return; end if;

  update public.payments set status = 'failed', updated_at = now()
  where id = p_payment_id and status = 'pending';
  if not found then return; end if;

  update public.orders set payment_status = 'failed', status = 'cancelled'
  where id = v_order_id;

  for v_item in
    select product_id, quantity from public.order_items where order_items.order_id = v_order_id
  loop
    update public.products set stock = coalesce(stock, 0) + v_item.quantity
    where id = v_item.product_id;
  end loop;
end;
$fail$;

create or replace function public.wisal_record_paymob_event(
  p_provider_order_id text,
  p_provider_transaction_id text,
  p_amount numeric,
  p_currency text,
  p_outcome text,
  p_event jsonb default '{}'::jsonb
) returns table(result text, order_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_order public.orders%rowtype;
  v_item record;
begin
  if p_provider_order_id is null or p_provider_transaction_id is null
     or p_amount is null or p_amount <= 0
     or p_currency <> 'SAR'
     or p_outcome not in ('paid', 'failed', 'cancelled', 'pending') then
    raise exception 'Invalid payment event';
  end if;

  if p_outcome = 'pending' then
    return query select 'pending'::text, null::uuid;
    return;
  end if;

  select * into v_payment
  from public.payments pay
  where pay.provider = 'paymob'
    and pay.metadata ->> 'paymob_order_id' = p_provider_order_id
  for update;

  if not found then
    raise exception 'No matching WISAL payment for Paymob order';
  end if;

  select * into v_order from public.orders o where o.id = v_payment.order_id for update;

  if v_payment.amount <> p_amount or v_payment.currency <> p_currency then
    raise exception 'Payment amount or currency mismatch';
  end if;

  if v_payment.status = 'succeeded' then
    if p_outcome = 'paid' then
      return query select 'already_paid'::text, v_order.id;
      return;
    end if;
    raise exception 'Conflicting event for an already paid order';
  end if;

  if v_payment.status <> 'pending' then
    return query select 'already_processed'::text, v_order.id;
    return;
  end if;

  if p_outcome = 'paid' then
    update public.payments
      set status = 'succeeded', provider_transaction_id = p_provider_transaction_id,
          metadata = metadata || jsonb_build_object('last_verified_event', p_event),
          updated_at = now()
    where id = v_payment.id;
    update public.orders
      set payment_status = 'paid', status = 'confirmed',
          payment_method = 'paymob', payment_reference = p_provider_transaction_id,
          paid_at = now()
    where id = v_order.id;
    return query select 'paid'::text, v_order.id;
    return;
  end if;

  update public.payments
    set status = case when p_outcome = 'failed' then 'failed' else 'cancelled' end,
        provider_transaction_id = p_provider_transaction_id,
        metadata = metadata || jsonb_build_object('last_verified_event', p_event),
        updated_at = now()
  where id = v_payment.id;

  update public.orders
    set payment_status = case when p_outcome = 'failed' then 'failed' else 'failed' end,
        status = 'cancelled'
  where id = v_order.id;

  -- Release stock exactly once: only the pending -> terminal transition reaches here.
  for v_item in
    select product_id, quantity from public.order_items where order_items.order_id = v_order.id
  loop
    update public.products
      set stock = coalesce(stock, 0) + v_item.quantity
    where id = v_item.product_id;
  end loop;

  return query select 'not_paid'::text, v_order.id;
end;
$$;

revoke all on function public.wisal_create_pending_order(uuid,jsonb,text,text) from public, anon, authenticated;
revoke all on function public.wisal_record_paymob_event(text,text,numeric,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.wisal_fail_checkout(uuid) from public, anon, authenticated;
grant execute on function public.wisal_create_pending_order(uuid,jsonb,text,text) to service_role;
grant execute on function public.wisal_record_paymob_event(text,text,numeric,text,text,jsonb) to service_role;
grant execute on function public.wisal_fail_checkout(uuid) to service_role;

commit;
