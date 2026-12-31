-- Atomic, idempotent application of verified Tap charge events.
-- Service-role only. Does not expose checkout or enable live collection.
alter table public.orders
  add column if not exists payment_status text not null default 'unpaid';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_payment_status_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_payment_status_check
      check (payment_status in ('unpaid','pending','paid','failed','partially_refunded','refunded','disputed'));
  end if;
end $$;

create or replace function public.wisal_apply_tap_charge_event(
  p_payment_intent_id uuid,
  p_provider_event_id text,
  p_provider_charge_id text,
  p_idempotency_key text,
  p_order_id uuid,
  p_amount_minor bigint,
  p_currency text,
  p_provider_status text,
  p_payload_sha256 text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_intent public.payment_intents%rowtype;
  v_next_status text;
  v_duplicate boolean;
begin
  if p_currency <> 'SAR' or p_amount_minor <= 0
    or p_provider_charge_id !~ '^chg_[A-Za-z0-9]+$'
    or p_provider_event_id is null or length(p_provider_event_id) > 300
    or p_idempotency_key is null or length(p_idempotency_key) > 128
    or p_payload_sha256 !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid verified Tap event parameters';
  end if;

  select * into v_intent
  from public.payment_intents
  where id = p_payment_intent_id
  for update;

  if not found then raise exception 'Payment intent not found'; end if;
  if v_intent.provider <> 'tap' or v_intent.environment <> 'sandbox'
    or v_intent.order_id <> p_order_id
    or v_intent.idempotency_key <> p_idempotency_key
    or v_intent.amount_minor <> p_amount_minor
    or v_intent.currency <> p_currency then
    raise exception 'Tap event does not match the stored payment snapshot';
  end if;
  if v_intent.provider_charge_id is not null
    and v_intent.provider_charge_id <> p_provider_charge_id then
    raise exception 'Tap charge ID mismatch';
  end if;

  select exists (
    select 1 from public.payment_events
    where provider = 'tap' and provider_event_id = p_provider_event_id
  ) into v_duplicate;
  if v_duplicate then
    return jsonb_build_object('duplicate', true, 'status', v_intent.status);
  end if;

  case p_provider_status
    when 'CAPTURED' then v_next_status := 'captured';
    when 'INITIATED' then v_next_status := 'initiated';
    when 'IN_PROGRESS' then v_next_status := 'initiated';
    when 'PENDING' then v_next_status := 'initiated';
    when 'TIMEDOUT' then v_next_status := 'expired';
    when 'ABANDONED' then v_next_status := 'expired';
    when 'FAILED' then v_next_status := 'failed';
    when 'DECLINED' then v_next_status := 'failed';
    when 'CANCELLED' then v_next_status := 'failed';
    when 'RESTRICTED' then v_next_status := 'failed';
    when 'VOID' then v_next_status := 'failed';
    else raise exception 'Unsupported Tap charge status: %', p_provider_status;
  end case;

  insert into public.payment_events (
    payment_intent_id, provider, provider_event_id, event_type, payload_sha256
  ) values (
    p_payment_intent_id, 'tap', p_provider_event_id, p_provider_status, p_payload_sha256
  ) on conflict (provider, provider_event_id) do nothing;

  update public.payment_intents
  set provider_charge_id = coalesce(provider_charge_id, p_provider_charge_id),
      status = v_next_status
  where id = p_payment_intent_id;

  if v_next_status = 'captured' then
    update public.orders
    set payment_status = 'paid',
        status = case when status = 'pending' then 'confirmed' else status end
    where id = p_order_id
      and status in ('pending','confirmed');
    if not found then raise exception 'Order is not eligible for paid confirmation'; end if;

    insert into public.payment_ledger_entries (
      payment_intent_id, entry_type, direction, amount_minor, currency, external_reference
    ) values (
      p_payment_intent_id, 'customer_collection', 'credit', p_amount_minor, 'SAR', p_provider_charge_id
    ) on conflict do nothing;
  elsif v_next_status = 'initiated' then
    update public.orders set payment_status = 'pending' where id = p_order_id and payment_status <> 'paid';
  elsif v_next_status = 'failed' then
    update public.orders set payment_status = 'failed' where id = p_order_id and payment_status <> 'paid';
  end if;

  update public.payment_events
  set processed_at = now()
  where provider = 'tap' and provider_event_id = p_provider_event_id;

  return jsonb_build_object('duplicate', false, 'status', v_next_status);
end;
$$;

revoke all on function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  from public, anon, authenticated;
grant execute on function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  to service_role;
