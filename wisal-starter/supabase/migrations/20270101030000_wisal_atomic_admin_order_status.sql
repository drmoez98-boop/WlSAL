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
