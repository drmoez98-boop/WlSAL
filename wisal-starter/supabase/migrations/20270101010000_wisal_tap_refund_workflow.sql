-- WISAL admin-controlled Tap sandbox refund workflow.
-- Refund reservations prevent concurrent over-refunds. Only verified REFUNDED
-- provider state changes the payment/order and posts the reversing journal.
-- No live refunds or payout execution are enabled.

create table if not exists public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.payment_intents(id) on delete restrict,
  provider text not null default 'tap' check (provider = 'tap'),
  environment text not null default 'sandbox' check (environment = 'sandbox'),
  provider_charge_id text not null,
  provider_refund_id text unique,
  idempotency_key text not null unique,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'SAR' check (currency = 'SAR'),
  reason text not null check (reason in ('duplicate','fraudulent','requested_by_customer')),
  status text not null default 'pending'
    check (status in ('pending','accepted','refunded','declined','failed','restricted','unknown')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (payment_intent_id, idempotency_key)
);

create index if not exists payment_refunds_intent_status_idx
  on public.payment_refunds(payment_intent_id, status, created_at desc);

alter table public.payment_refunds enable row level security;
revoke all on public.payment_refunds from public, anon, authenticated;
grant all on public.payment_refunds to service_role;

create or replace function public.wisal_reserve_tap_refund(
  p_payment_intent_id uuid,
  p_amount_minor bigint,
  p_reason text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_intent public.payment_intents%rowtype;
  v_refund public.payment_refunds%rowtype;
  v_reserved bigint;
begin
  if p_payment_intent_id is null or p_amount_minor is null or p_amount_minor <= 0
    or p_reason not in ('duplicate','fraudulent','requested_by_customer')
    or p_idempotency_key is null or length(p_idempotency_key) < 12 or length(p_idempotency_key) > 128
    or p_idempotency_key !~ '^[A-Za-z0-9:_-]+$' then
    raise exception 'Invalid refund request';
  end if;

  select * into v_intent
  from public.payment_intents
  where id = p_payment_intent_id
  for update;
  if not found or v_intent.provider <> 'tap' or v_intent.environment <> 'sandbox'
    or v_intent.currency <> 'SAR' or v_intent.provider_charge_id is null
    or v_intent.status not in ('captured','partially_refunded') then
    raise exception 'Payment is not eligible for a sandbox refund';
  end if;

  select * into v_refund
  from public.payment_refunds
  where idempotency_key = p_idempotency_key
  for update;
  if found then
    if v_refund.payment_intent_id <> p_payment_intent_id
      or v_refund.amount_minor <> p_amount_minor
      or v_refund.reason <> p_reason then
      raise exception 'Refund idempotency key was reused with different details';
    end if;
    return jsonb_build_object(
      'refund_id',v_refund.id,'provider_refund_id',v_refund.provider_refund_id,
      'provider_charge_id',v_refund.provider_charge_id,'amount_minor',v_refund.amount_minor,
      'idempotency_key',v_refund.idempotency_key,'status',v_refund.status,'created_at',v_refund.created_at,'duplicate',true
    );
  end if;

  select coalesce(sum(amount_minor),0)::bigint into v_reserved
  from public.payment_refunds
  where payment_intent_id = p_payment_intent_id
    and status in ('pending','accepted','refunded','unknown');

  if v_reserved + p_amount_minor > v_intent.amount_minor then
    raise exception 'Refund amount exceeds the remaining captured balance';
  end if;

  insert into public.payment_refunds(
    payment_intent_id,provider_charge_id,idempotency_key,amount_minor,reason,status
  ) values (
    p_payment_intent_id,v_intent.provider_charge_id,p_idempotency_key,p_amount_minor,p_reason,'pending'
  ) returning * into v_refund;

  return jsonb_build_object(
    'refund_id',v_refund.id,'provider_refund_id',v_refund.provider_refund_id,
    'provider_charge_id',v_refund.provider_charge_id,'amount_minor',v_refund.amount_minor,
    'idempotency_key',v_refund.idempotency_key,'status',v_refund.status,'created_at',v_refund.created_at,'duplicate',false
  );
end;
$$;

create or replace function public.wisal_post_tap_refund_journal(
  p_refund_id uuid,
  p_payment_intent_id uuid,
  p_provider_refund_id text,
  p_amount_minor bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry_id uuid;
  v_payload jsonb;
begin
  if not exists (
    select 1 from public.payment_refunds
    where id=p_refund_id
      and payment_intent_id=p_payment_intent_id
      and provider_refund_id=p_provider_refund_id
      and amount_minor=p_amount_minor
      and status='refunded'
  ) then
    raise exception 'Only a verified completed refund may post a reversal journal';
  end if;

  v_payload := jsonb_build_array(
    jsonb_build_object('account_code','1150','debit_minor',p_amount_minor,'credit_minor',0,'line_memo','Refund of customer collection'),
    jsonb_build_object('account_code','1000','debit_minor',0,'credit_minor',p_amount_minor,'line_memo','Tap sandbox refund')
  );

  insert into public.wisal_journal_entries(
    payment_intent_id,idempotency_key,external_reference,currency,total_minor,request_payload,memo
  ) values (
    p_payment_intent_id,
    'tap-refund:' || p_provider_refund_id,
    'tap-refund:' || p_provider_refund_id,
    'SAR',p_amount_minor,v_payload,'Tap sandbox refund'
  )
  on conflict (payment_intent_id,idempotency_key) do nothing
  returning id into v_entry_id;

  if v_entry_id is null then
    select id into v_entry_id
    from public.wisal_journal_entries
    where payment_intent_id = p_payment_intent_id
      and idempotency_key = 'tap-refund:' || p_provider_refund_id;
    if not found then raise exception 'Refund journal idempotency conflict'; end if;
    return v_entry_id;
  end if;

  insert into public.wisal_journal_lines(journal_entry_id,account_id,debit_minor,credit_minor,line_memo)
  select v_entry_id,a.id,x.debit_minor,x.credit_minor,x.line_memo
  from jsonb_to_recordset(v_payload) as x(
    account_code text,debit_minor bigint,credit_minor bigint,line_memo text
  )
  join public.wisal_ledger_accounts a on a.account_code=x.account_code and a.is_active=true;

  if (select count(*) from public.wisal_journal_lines where journal_entry_id=v_entry_id) <> 2 then
    raise exception 'Refund journal accounts are not configured';
  end if;
  return v_entry_id;
end;
$$;

create or replace function public.wisal_apply_tap_refund_event(
  p_refund_id uuid,
  p_provider_refund_id text,
  p_provider_charge_id text,
  p_amount_minor bigint,
  p_currency text,
  p_provider_status text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_refund public.payment_refunds%rowtype;
  v_intent public.payment_intents%rowtype;
  v_payment_intent_id uuid;
  v_refunded bigint;
  v_journal_id uuid;
  v_next_status text;
begin
  if p_provider_refund_id !~ '^re_[A-Za-z0-9]+$'
    or p_provider_charge_id !~ '^chg_[A-Za-z0-9]+$'
    or p_amount_minor <= 0 or p_currency <> 'SAR'
    or p_idempotency_key is null or length(p_idempotency_key) > 128 then
    raise exception 'Invalid verified Tap refund event';
  end if;

  -- Lock payment intent before refund row, matching the reservation RPC lock order.
  -- This avoids a retry/webhook deadlock when both touch the same refund.
  select payment_intent_id into v_payment_intent_id
  from public.payment_refunds
  where id=p_refund_id;
  if not found then raise exception 'Refund request not found'; end if;

  select * into v_intent
  from public.payment_intents
  where id=v_payment_intent_id
  for update;
  if not found then raise exception 'Payment intent not found for refund'; end if;

  select * into v_refund
  from public.payment_refunds
  where id=p_refund_id
  for update;
  if not found or v_refund.payment_intent_id <> v_intent.id
    or v_refund.provider_charge_id <> p_provider_charge_id
    or v_refund.amount_minor <> p_amount_minor
    or v_refund.currency <> p_currency
    or v_refund.idempotency_key <> p_idempotency_key
    or v_intent.environment <> 'sandbox' then
    raise exception 'Tap refund does not match the stored refund request';
  end if;
  if v_refund.provider_refund_id is not null and v_refund.provider_refund_id <> p_provider_refund_id then
    raise exception 'Tap refund ID mismatch';
  end if;

  case p_provider_status
    when 'REFUNDED' then v_next_status := 'refunded';
    when 'ACCEPTED' then v_next_status := 'accepted';
    when 'PENDING' then v_next_status := 'pending';
    when 'DECLINED' then v_next_status := 'declined';
    when 'REJECTED' then v_next_status := 'declined';
    when 'FAILED' then v_next_status := 'failed';
    when 'RESTRICTED' then v_next_status := 'restricted';
    else v_next_status := 'unknown';
  end case;

  update public.payment_refunds
  set provider_refund_id=coalesce(provider_refund_id,p_provider_refund_id),
      status=v_next_status,updated_at=now()
  where id=p_refund_id;

  if v_next_status = 'refunded' then
    select coalesce(sum(amount_minor),0)::bigint into v_refunded
    from public.payment_refunds
    where payment_intent_id=v_intent.id and status='refunded';

    update public.payment_intents
    set status=case when v_refunded >= amount_minor then 'refunded' else 'partially_refunded' end
    where id=v_intent.id;

    update public.orders
    set payment_status=case when v_refunded >= v_intent.amount_minor then 'refunded' else 'partially_refunded' end
    where id=v_intent.order_id;

    v_journal_id := public.wisal_post_tap_refund_journal(
      p_refund_id,v_intent.id,p_provider_refund_id,p_amount_minor
    );
  end if;

  return jsonb_build_object(
    'refund_id',p_refund_id,'provider_refund_id',p_provider_refund_id,
    'status',v_next_status,'journal_id',v_journal_id
  );
end;
$$;

revoke all on function public.wisal_reserve_tap_refund(uuid,bigint,text,text) from public,anon,authenticated;
revoke all on function public.wisal_post_tap_refund_journal(uuid,uuid,text,bigint) from public,anon,authenticated;
revoke all on function public.wisal_apply_tap_refund_event(uuid,text,text,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.wisal_reserve_tap_refund(uuid,bigint,text,text) to service_role;
grant execute on function public.wisal_apply_tap_refund_event(uuid,text,text,bigint,text,text,text) to service_role;
