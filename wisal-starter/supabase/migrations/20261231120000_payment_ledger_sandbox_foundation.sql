-- Sandbox payment ledger foundation. This migration is NOT applied to production.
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
create table if not exists public.payment_ledger_entries (
 id uuid primary key default gen_random_uuid(),
 payment_intent_id uuid not null references public.payment_intents(id) on delete restrict,
 entry_type text not null check(entry_type in ('customer_collection','supplier_payable','wisal_retained','delivery_cost','tax','provider_fee','refund','chargeback','payout')),
 direction text not null check(direction in ('debit','credit')),
 amount_minor bigint not null check(amount_minor>0),
 currency text not null default 'SAR' check(currency='SAR'),
 external_reference text,
 created_at timestamptz not null default now(),
 unique(payment_intent_id,entry_type,direction,external_reference)
);
alter table public.payment_intents enable row level security;
alter table public.payment_events enable row level security;
alter table public.payment_ledger_entries enable row level security;
revoke all on public.payment_intents,public.payment_events,public.payment_ledger_entries from public,anon,authenticated;
grant all on public.payment_intents,public.payment_events,public.payment_ledger_entries to service_role;
create or replace function public.wisal_guard_payment_snapshot_immutable()
returns trigger language plpgsql set search_path='' as $$
begin
 if new.order_id is distinct from old.order_id or new.customer_id is distinct from old.customer_id
 or new.amount_minor is distinct from old.amount_minor or new.currency is distinct from old.currency
 or new.environment is distinct from old.environment or new.idempotency_key is distinct from old.idempotency_key
 or new.order_snapshot is distinct from old.order_snapshot then
 raise exception 'Payment order snapshot is immutable';
 end if;
 return new;
end; $$;
revoke all on function public.wisal_guard_payment_snapshot_immutable() from public,anon,authenticated;
drop trigger if exists payment_intents_snapshot_immutable on public.payment_intents;
create trigger payment_intents_snapshot_immutable before update on public.payment_intents
for each row execute function public.wisal_guard_payment_snapshot_immutable();
