-- Restore same-key concurrent checkout idempotency after the private cost-snapshot
-- migration replaces the checkout function body. Keep the cost-aware implementation
-- intact under a private name and expose a narrow retry-safe wrapper.
alter function public.wisal_create_order_atomic(
  uuid, text, jsonb, text, text, text, text
) rename to wisal_create_order_atomic_cost_snapshot_impl;

revoke all on function public.wisal_create_order_atomic_cost_snapshot_impl(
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
    return public.wisal_create_order_atomic_cost_snapshot_impl(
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
      -- The competing transaction may have committed this customer's key.
      -- The implementation subtransaction has rolled back before this lookup.
      select o.id into v_order_id
      from public.orders o
      where o.customer_id = p_customer_id
        and o.checkout_request_key = p_request_key;

      if v_order_id is not null then
        return v_order_id;
      end if;

      -- Do not disguise unrelated unique-constraint failures.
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
