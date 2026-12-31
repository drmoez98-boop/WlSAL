-- Prevent delayed Tap events from downgrading captured/refunded payments.
-- The original verified processor is retained as a private implementation;
-- this wrapper records stale events but never overwrites a terminal payment state.

alter function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  rename to wisal_apply_tap_charge_event_v1;

create or replace function public.wisal_apply_tap_charge_event_v1(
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
  v_order_status text;
  v_journal_result jsonb;
  v_journal_lines jsonb;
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
    select status into v_order_status
    from public.orders
    where id = p_order_id
    for update;

    if not found then raise exception 'Order not found for captured Tap charge'; end if;

    if v_order_status = 'cancelled' then
      update public.orders
      set payment_status = 'disputed'
      where id = p_order_id;
    else
      update public.orders
      set payment_status = 'paid',
          status = case when status = 'pending' then 'confirmed' else status end
      where id = p_order_id
        and status in ('pending','confirmed');
      if not found then
        raise exception 'Order is not eligible for paid confirmation';
      end if;
    end if;

    insert into public.payment_ledger_entries (
      payment_intent_id, entry_type, direction, amount_minor, currency, external_reference
    ) values (
      p_payment_intent_id, 'customer_collection', 'credit', p_amount_minor, 'SAR', p_provider_charge_id
    ) on conflict do nothing;

    v_journal_lines := jsonb_build_array(
      jsonb_build_object(
        'account_code','1000',
        'debit_minor',p_amount_minor,
        'credit_minor',0,
        'line_memo','Verified Tap sandbox capture'
      ),
      jsonb_build_object(
        'account_code','1150',
        'debit_minor',0,
        'credit_minor',p_amount_minor,
        'line_memo','Customer collection awaiting approved allocation'
      )
    );

    v_journal_result := public.wisal_post_balanced_journal(
      p_payment_intent_id,
      'tap-capture:' || p_provider_charge_id,
      'tap-capture:' || p_provider_charge_id,
      p_amount_minor,
      'Tap sandbox capture — funds awaiting allocation',
      v_journal_lines
    );

    if v_order_status = 'cancelled' then
      update public.payment_events
      set processed_at = now()
      where provider = 'tap' and provider_event_id = p_provider_event_id;
      return jsonb_build_object(
        'duplicate', false,
        'status', 'captured_needs_review',
        'order_status', 'cancelled',
        'payment_status', 'disputed',
        'journal', v_journal_result
      );
    end if;
  elsif v_next_status = 'initiated' then
    update public.orders set payment_status = 'pending' where id = p_order_id and payment_status <> 'paid';
  elsif v_next_status = 'failed' then
    update public.orders set payment_status = 'failed' where id = p_order_id and payment_status <> 'paid';
  end if;

  update public.payment_events
  set processed_at = now()
  where provider = 'tap' and provider_event_id = p_provider_event_id;

  return jsonb_build_object(
    'duplicate', false,
    'status', v_next_status,
    'journal', v_journal_result
  );
end;
$$;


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
  v_duplicate boolean;
begin
  if p_payment_intent_id is null or p_order_id is null
    or p_currency is distinct from 'SAR'
    or p_amount_minor is null or p_amount_minor <= 0
    or p_provider_charge_id is null or p_provider_charge_id !~ '^chg_[A-Za-z0-9]+
      'CAPTURED','INITIATED','IN_PROGRESS','PENDING','TIMEDOUT','ABANDONED',
      'FAILED','DECLINED','CANCELLED','RESTRICTED','VOID'
    ) then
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

  -- Captured, refunded, and disputed states are terminal for charge webhooks.
  -- Failed/expired intents may still receive a genuine late CAPTURED event,
  -- which the original processor handles (including cancelled-order review).
  if v_intent.status in ('captured','partially_refunded','refunded','disputed')
    or (v_intent.status in ('failed','expired') and p_provider_status <> 'CAPTURED') then
    insert into public.payment_events(
      payment_intent_id,provider,provider_event_id,event_type,payload_sha256
    ) values (
      p_payment_intent_id,'tap',p_provider_event_id,p_provider_status,p_payload_sha256
    ) on conflict (provider,provider_event_id) do nothing;

    update public.payment_events
    set processed_at = now()
    where provider = 'tap' and provider_event_id = p_provider_event_id;

    return jsonb_build_object(
      'duplicate', false,
      'ignored_stale', true,
      'status', v_intent.status
    );
  end if;

  return public.wisal_apply_tap_charge_event_v1(
    p_payment_intent_id,p_provider_event_id,p_provider_charge_id,
    p_idempotency_key,p_order_id,p_amount_minor,p_currency,
    p_provider_status,p_payload_sha256
  );
end;
$$;

revoke all on function public.wisal_apply_tap_charge_event_v1(uuid,text,text,text,uuid,bigint,text,text,text)
  from public, anon, authenticated, service_role;
revoke all on function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  from public, anon, authenticated;
grant execute on function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  to service_role;

    or p_provider_event_id is null or length(p_provider_event_id) < 1 or length(p_provider_event_id) > 300
    or p_idempotency_key is null or length(p_idempotency_key) < 1 or length(p_idempotency_key) > 128
    or p_payload_sha256 is null or p_payload_sha256 !~ '^[a-f0-9]{64}
      'CAPTURED','INITIATED','IN_PROGRESS','PENDING','TIMEDOUT','ABANDONED',
      'FAILED','DECLINED','CANCELLED','RESTRICTED','VOID'
    ) then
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

  -- Captured, refunded, and disputed states are terminal for charge webhooks.
  -- Failed/expired intents may still receive a genuine late CAPTURED event,
  -- which the original processor handles (including cancelled-order review).
  if v_intent.status in ('captured','partially_refunded','refunded','disputed')
    or (v_intent.status in ('failed','expired') and p_provider_status <> 'CAPTURED') then
    insert into public.payment_events(
      payment_intent_id,provider,provider_event_id,event_type,payload_sha256
    ) values (
      p_payment_intent_id,'tap',p_provider_event_id,p_provider_status,p_payload_sha256
    ) on conflict (provider,provider_event_id) do nothing;

    update public.payment_events
    set processed_at = now()
    where provider = 'tap' and provider_event_id = p_provider_event_id;

    return jsonb_build_object(
      'duplicate', false,
      'ignored_stale', true,
      'status', v_intent.status
    );
  end if;

  return public.wisal_apply_tap_charge_event_v1(
    p_payment_intent_id,p_provider_event_id,p_provider_charge_id,
    p_idempotency_key,p_order_id,p_amount_minor,p_currency,
    p_provider_status,p_payload_sha256
  );
end;
$$;

revoke all on function public.wisal_apply_tap_charge_event_v1(uuid,text,text,text,uuid,bigint,text,text,text)
  from public, anon, authenticated, service_role;
revoke all on function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  from public, anon, authenticated;
grant execute on function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  to service_role;

    or p_provider_status is null
    or p_provider_status not in (
      'CAPTURED','INITIATED','IN_PROGRESS','PENDING','TIMEDOUT','ABANDONED',
      'FAILED','DECLINED','CANCELLED','RESTRICTED','VOID'
    ) then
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

  -- Captured, refunded, and disputed states are terminal for charge webhooks.
  -- Failed/expired intents may still receive a genuine late CAPTURED event,
  -- which the original processor handles (including cancelled-order review).
  if v_intent.status in ('captured','partially_refunded','refunded','disputed')
    or (v_intent.status in ('failed','expired') and p_provider_status <> 'CAPTURED') then
    insert into public.payment_events(
      payment_intent_id,provider,provider_event_id,event_type,payload_sha256
    ) values (
      p_payment_intent_id,'tap',p_provider_event_id,p_provider_status,p_payload_sha256
    ) on conflict (provider,provider_event_id) do nothing;

    update public.payment_events
    set processed_at = now()
    where provider = 'tap' and provider_event_id = p_provider_event_id;

    return jsonb_build_object(
      'duplicate', false,
      'ignored_stale', true,
      'status', v_intent.status
    );
  end if;

  return public.wisal_apply_tap_charge_event_v1(
    p_payment_intent_id,p_provider_event_id,p_provider_charge_id,
    p_idempotency_key,p_order_id,p_amount_minor,p_currency,
    p_provider_status,p_payload_sha256
  );
end;
$$;

revoke all on function public.wisal_apply_tap_charge_event_v1(uuid,text,text,text,uuid,bigint,text,text,text)
  from public, anon, authenticated, service_role;
revoke all on function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  from public, anon, authenticated;
grant execute on function public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)
  to service_role;
