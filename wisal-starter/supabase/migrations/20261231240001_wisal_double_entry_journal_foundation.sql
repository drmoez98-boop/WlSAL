-- WISAL balanced double-entry journal foundation.
-- Repository-only until the full migration chain is rehearsed and separately approved.
-- No live payment, payout, or launch flag is enabled by this migration.

create table if not exists public.wisal_ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  account_code text not null unique check (account_code ~ '^[0-9]{4}$'),
  account_name text not null,
  account_type text not null check (account_type in ('asset','liability','equity','income','expense')),
  normal_balance text not null check (normal_balance in ('debit','credit')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.wisal_ledger_accounts (account_code, account_name, account_type, normal_balance)
values
  ('1000','Tap clearing','asset','debit'),
  ('1100','Supplier payables','liability','credit'),
  ('1200','WISAL operating revenue','income','credit'),
  ('1300','Delivery partner payables','liability','credit'),
  ('1400','Tax payable','liability','credit'),
  ('1500','Payment provider fees','expense','debit'),
  ('1600','Customer refunds and chargebacks','expense','debit'),
  ('1700','Supplier payout clearing','asset','debit')
on conflict (account_code) do nothing;

create table if not exists public.wisal_journal_entries (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.payment_intents(id) on delete restrict,
  idempotency_key text not null,
  external_reference text not null,
  currency text not null default 'SAR' check (currency = 'SAR'),
  total_minor bigint not null check (total_minor > 0),
  request_payload jsonb not null,
  memo text not null,
  posted_at timestamptz not null default now(),
  unique (payment_intent_id, idempotency_key),
  unique (external_reference)
);

create table if not exists public.wisal_journal_lines (
  id uuid primary key default gen_random_uuid(),
  journal_entry_id uuid not null references public.wisal_journal_entries(id) on delete restrict,
  account_id uuid not null references public.wisal_ledger_accounts(id) on delete restrict,
  debit_minor bigint not null default 0 check (debit_minor >= 0),
  credit_minor bigint not null default 0 check (credit_minor >= 0),
  line_memo text,
  created_at timestamptz not null default now(),
  check ((debit_minor > 0 and credit_minor = 0) or (credit_minor > 0 and debit_minor = 0)),
  unique (journal_entry_id, account_id)
);

create index if not exists wisal_journal_entries_payment_date_idx
  on public.wisal_journal_entries(payment_intent_id, posted_at desc);
create index if not exists wisal_journal_lines_account_idx
  on public.wisal_journal_lines(account_id, created_at desc);

alter table public.wisal_ledger_accounts enable row level security;
alter table public.wisal_journal_entries enable row level security;
alter table public.wisal_journal_lines enable row level security;
revoke all on public.wisal_ledger_accounts, public.wisal_journal_entries, public.wisal_journal_lines
  from public, anon, authenticated;
grant all on public.wisal_ledger_accounts, public.wisal_journal_entries, public.wisal_journal_lines
  to service_role;

create or replace function public.wisal_reject_journal_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Posted accounting journals are immutable; use a reversing journal';
end;
$$;
revoke all on function public.wisal_reject_journal_mutation() from public, anon, authenticated;

drop trigger if exists wisal_journal_entries_immutable on public.wisal_journal_entries;
create trigger wisal_journal_entries_immutable
before update or delete on public.wisal_journal_entries
for each row execute function public.wisal_reject_journal_mutation();

drop trigger if exists wisal_journal_lines_immutable on public.wisal_journal_lines;
create trigger wisal_journal_lines_immutable
before update or delete on public.wisal_journal_lines
for each row execute function public.wisal_reject_journal_mutation();

create or replace function public.wisal_post_balanced_journal(
  p_payment_intent_id uuid,
  p_idempotency_key text,
  p_external_reference text,
  p_total_minor bigint,
  p_memo text,
  p_lines jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_intent public.payment_intents%rowtype;
  v_entry_id uuid;
  v_existing_payload jsonb;
  v_debits numeric := 0;
  v_credits numeric := 0;
  v_count integer := 0;
  v_line record;
  v_account_id uuid;
begin
  if p_idempotency_key is null or length(p_idempotency_key) < 8 or length(p_idempotency_key) > 128
    or p_external_reference is null or length(p_external_reference) < 3 or length(p_external_reference) > 180
    or p_memo is null or length(p_memo) < 2 or length(p_memo) > 500
    or p_total_minor is null or p_total_minor <= 0
    or jsonb_typeof(p_lines) <> 'array' then
    raise exception 'Invalid accounting journal request';
  end if;

  select * into v_intent
  from public.payment_intents
  where id = p_payment_intent_id
  for share;

  if not found or v_intent.environment <> 'sandbox' or v_intent.currency <> 'SAR'
    or v_intent.status not in ('captured','partially_refunded','refunded','disputed')
    or v_intent.amount_minor <> p_total_minor then
    raise exception 'Journal must match a captured SAR sandbox payment';
  end if;

  select count(*),
         coalesce(sum((x.debit_minor)::numeric),0),
         coalesce(sum((x.credit_minor)::numeric),0)
    into v_count, v_debits, v_credits
  from jsonb_to_recordset(p_lines) as x(
    account_code text,
    debit_minor bigint,
    credit_minor bigint,
    line_memo text
  );

  if v_count < 2 or v_count > 20 or v_debits <> v_credits
    or v_debits <> p_total_minor then
    raise exception 'Journal lines must balance exactly to the payment total';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_lines) as x(account_code text, debit_minor bigint, credit_minor bigint, line_memo text)
    where x.account_code is null
      or x.debit_minor is null or x.credit_minor is null
      or x.debit_minor < 0 or x.credit_minor < 0
      or not ((x.debit_minor > 0 and x.credit_minor = 0) or (x.credit_minor > 0 and x.debit_minor = 0))
      or length(coalesce(x.line_memo,'')) > 500
  ) then
    raise exception 'Invalid journal line';
  end if;

  if (select count(*) from jsonb_to_recordset(p_lines) as x(account_code text, debit_minor bigint, credit_minor bigint, line_memo text))
     <> (select count(distinct x.account_code) from jsonb_to_recordset(p_lines) as x(account_code text, debit_minor bigint, credit_minor bigint, line_memo text)) then
    raise exception 'Duplicate account codes are not allowed in a journal';
  end if;

  insert into public.wisal_journal_entries(
    payment_intent_id, idempotency_key, external_reference, currency,
    total_minor, request_payload, memo
  ) values (
    p_payment_intent_id, p_idempotency_key, p_external_reference, 'SAR',
    p_total_minor, p_lines, p_memo
  )
  on conflict (payment_intent_id, idempotency_key) do nothing
  returning id into v_entry_id;

  if v_entry_id is null then
    select id, request_payload into v_entry_id, v_existing_payload
    from public.wisal_journal_entries
    where payment_intent_id = p_payment_intent_id
      and idempotency_key = p_idempotency_key
    for share;
    if v_existing_payload is distinct from p_lines then
      raise exception 'Journal idempotency key was reused with different lines';
    end if;
    return jsonb_build_object('journal_id',v_entry_id,'duplicate',true,'total_minor',p_total_minor);
  end if;

  for v_line in
    select * from jsonb_to_recordset(p_lines) as x(
      account_code text,
      debit_minor bigint,
      credit_minor bigint,
      line_memo text
    )
  loop
    select id into v_account_id
    from public.wisal_ledger_accounts
    where account_code = v_line.account_code and is_active = true;
    if not found then raise exception 'Unknown or inactive ledger account: %', v_line.account_code; end if;

    insert into public.wisal_journal_lines(
      journal_entry_id, account_id, debit_minor, credit_minor, line_memo
    ) values (
      v_entry_id, v_account_id, v_line.debit_minor, v_line.credit_minor, v_line.line_memo
    );
  end loop;

  return jsonb_build_object('journal_id',v_entry_id,'duplicate',false,'total_minor',p_total_minor);
end;
$$;

revoke all on function public.wisal_post_balanced_journal(uuid,text,text,bigint,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.wisal_post_balanced_journal(uuid,text,text,bigint,text,jsonb)
  to service_role;
