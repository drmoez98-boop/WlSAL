-- Preserve refund state monotonicity and immutable refund snapshots.
create or replace function public.wisal_guard_payment_refund_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.payment_intent_id is distinct from old.payment_intent_id
    or new.provider is distinct from old.provider
    or new.environment is distinct from old.environment
    or new.provider_charge_id is distinct from old.provider_charge_id
    or new.idempotency_key is distinct from old.idempotency_key
    or new.amount_minor is distinct from old.amount_minor
    or new.currency is distinct from old.currency
    or new.reason is distinct from old.reason then
    raise exception 'Refund request snapshot is immutable';
  end if;

  if old.provider_refund_id is not null
    and new.provider_refund_id is distinct from old.provider_refund_id then
    raise exception 'Provider refund ID cannot be replaced once assigned';
  end if;

  if old.status = 'refunded' and new.status is distinct from 'refunded' then
    raise exception 'A completed refund cannot move backwards';
  end if;

  if old.status in ('declined','failed','restricted')
    and new.status not in (old.status,'refunded') then
    raise exception 'A terminal refund result cannot move backwards';
  end if;

  if old.status = 'accepted' and new.status = 'pending' then
    raise exception 'An accepted refund cannot return to pending';
  end if;

  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.wisal_guard_payment_refund_transition() from public, anon, authenticated;

drop trigger if exists payment_refunds_transition_guard on public.payment_refunds;
create trigger payment_refunds_transition_guard
before update on public.payment_refunds
for each row execute function public.wisal_guard_payment_refund_transition();
