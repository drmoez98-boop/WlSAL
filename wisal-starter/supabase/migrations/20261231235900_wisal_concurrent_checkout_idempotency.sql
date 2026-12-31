-- Make checkout retries safe when two requests with the same customer/key race.
-- The underlying implementation already reserves stock atomically. This wrapper
-- converts the losing unique-index race into the original order ID.
alter function public.wisal_create_order_atomic(
  uuid, text, jsonb, text, text, text, text
) rename to wisal_create_order_atomic_impl;

revoke all on function public.wisal_create_order_atomic_impl(
  uuid, text, jsonb, text, text, text, text
) from public, anon, authenticated;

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
begin
  begin
    return public.wisal_create_order_atomic_impl(
      p_customer_id,
      p_request_key,
      p_items,
      p_delivery_address,
      p_delivery_city,
      p_delivery_district,
      p_customer_phone
    );
  exception
    when unique_violation then
      -- The unique checkout key may have been committed by a concurrent request.
      -- The implementation's subtransaction is rolled back before this lookup.
      select o.id into v_order_id
      from public.orders o
      where o.customer_id = p_customer_id
        and o.checkout_request_key = p_request_key;

      if v_order_id is not null then
        return v_order_id;
      end if;

      -- Preserve unrelated unique-constraint failures.
      raise;
  end;
end;
$$;

revoke all on function public.wisal_create_order_atomic(
  uuid, text, jsonb, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.wisal_create_order_atomic(
  uuid, text, jsonb, text, text, text, text
) to service_role;
