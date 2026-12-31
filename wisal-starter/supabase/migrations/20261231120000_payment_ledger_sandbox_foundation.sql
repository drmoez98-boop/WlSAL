-- Sandbox payment ledger foundation. Do not apply until reviewed and sandbox credentials are available.
create table if not exists public.payment_intents (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders(id) on delete restrict,
 customer_id uuid not null references auth.users(id) on delete restrict,
 provider text not null default 'tap' check(provider='tap'),
 environment text not null default 'sandbox' check(environment='sandbox'),
 currency text not null default 'SAR' check(currency='SAR'),
 amount_minor bigint not null check(amount_minor>0),
 idempotency_key text not null unique,
 provider_charge_id text unique,
 status text not null default 'pending' check(status in ('pending','initiated','captured','failed','expired','partially_refunded','refunded','disputed')),
 order_snapshot jsonb not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists payment_intents_order_id_idx on public.payment_intents(order_id);
create table if not exists public.payment_events (
 id uuid primary key default gen_random_uuid(),
 payment_intent_id uuid not null references public.payment_intents(id) on delete restrict,
 provider text not null default 'tap' check(provider='tap'),
 provider_event_id text not null,
 event_type text not null,
 payload_sha256 text not null check(payload_sha256 ~ '^[a-f0-9]{64}$'),
 processed_at timestamptz,
 received_at timestamptz not null default now(),
 unique(provider,provider_event_id)
);
create index if not exists payment_events_intent_id_idx on public.payment_events(payment_intent_id);
create table if not exists public.payment_ledger_entries (
 id uuid primary key default gen_random_uuid(),
 payment_intent_id uuid not null references public.payment_intents(id) on delete restrict,
 entry_type text not null check(entry_type in ('customer_collection','supplier_payable','wisal_retained','delivery_cost','tax','provider_fee','refund','chargeback','payout')),
 direction text not null check(direction in ('debit','credit')),
 amount_minor bigint not null check(amount_minor>0),
 currency text not null default 'SAR' check(currency='SAR'),
 external_reference text not null,
 created_at timestamptz not null default now(),
 unique(payment_intent_id,entry_type,direction,external_reference)
);
create index if not exists payment_ledger_intent_id_idx on public.payment_ledger_entries(payment_intent_id);

alter table public.payment_intents enable row level security;
alter table public.payment_events enable row level security;
alter table public.payment_ledger_entries enable row level security;
revoke all on public.payment_intents,public.payment_events,public.payment_ledger_entries from public,anon,authenticated;
grant all on public.payment_intents,public.payment_events,public.payment_ledger_entries to service_role;

create or replace function public.wisal_guard_payment_snapshot_immutable()
returns trigger language plpgsql set search_path='' as $$
declare
 v_order_customer uuid;
 v_order_total numeric;
begin
 if tg_op = 'INSERT' then
   select o.customer_id, o.total_amount into v_order_customer, v_order_total
   from public.orders as o where o.id = new.order_id for share;
   if not found then raise exception 'Payment order does not exist'; end if;
   if v_order_customer is null or v_order_customer is distinct from new.customer_id then
     raise exception 'Payment customer does not own this order';
   end if;
   if v_order_total is null or v_order_total * 100 <> trunc(v_order_total * 100)
      or (v_order_total * 100)::bigint <> new.amount_minor then
     raise exception 'Payment amount does not match order total';
   end if;
   return new;
 end if;

 if new.provider is distinct from old.provider
   or new.order_id is distinct from old.order_id
   or new.customer_id is distinct from old.customer_id
   or new.amount_minor is distinct from old.amount_minor
   or new.currency is distinct from old.currency
   or new.environment is distinct from old.environment
   or new.idempotency_key is distinct from old.idempotency_key
   or new.order_snapshot is distinct from old.order_snapshot then
   raise exception 'Payment order snapshot is immutable';
 end if;
 if old.provider_charge_id is not null and new.provider_charge_id is distinct from old.provider_charge_id then
   raise exception 'Provider charge ID cannot be replaced once assigned';
 end if;
 if new.status is distinct from old.status and not (
   (old.status = 'pending' and new.status in ('initiated','captured','failed','expired')) or
   (old.status = 'initiated' and new.status in ('captured','failed','expired')) or
   (old.status = 'captured' and new.status in ('partially_refunded','refunded','disputed')) or
   (old.status = 'partially_refunded' and new.status in ('refunded','disputed'))
 ) then
   raise exception 'Invalid payment status transition: % -> %', old.status, new.status;
 end if;
 new.updated_at = now();
 return new;
end;
$$;
revoke all on function public.wisal_guard_payment_snapshot_immutable() from public,anon,authenticated;
drop trigger if exists payment_intents_snapshot_immutable on public.payment_intents;
create trigger payment_intents_snapshot_immutable
before insert or update on public.payment_intents
for each row execute function public.wisal_guard_payment_snapshot_immutable();

-- Financial ledger is append-only: corrections are represented by compensating entries.
create or replace function public.wisal_reject_payment_ledger_mutation()
returns trigger language plpgsql set search_path='' as $$
begin
 raise exception 'Payment ledger entries are append-only';
end;
$$;
revoke all on function public.wisal_reject_payment_ledger_mutation() from public,anon,authenticated;
drop trigger if exists payment_ledger_entries_append_only on public.payment_ledger_entries;
create trigger payment_ledger_entries_append_only
before update or delete on public.payment_ledger_entries
for each row execute function public.wisal_reject_payment_ledger_mutation();

-- Once a payment intent exists, customer ownership and order total are frozen.
create or replace function public.wisal_prevent_paid_order_snapshot_change()
returns trigger language plpgsql set search_path='' as $$
begin
 if (new.customer_id is distinct from old.customer_id or new.total_amount is distinct from old.total_amount)
   and exists (select 1 from public.payment_intents as p where p.order_id = old.id and p.status not in ('failed','expired')) then
   raise exception 'Order customer and total are locked after payment initiation';
 end if;
 return new;
end;
$$;
revoke all on function public.wisal_prevent_paid_order_snapshot_change() from public,anon,authenticated;
drop trigger if exists orders_payment_snapshot_guard on public.orders;
create trigger orders_payment_snapshot_guard
before update on public.orders
for each row execute function public.wisal_prevent_paid_order_snapshot_change();
