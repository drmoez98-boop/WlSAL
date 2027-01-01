-- Runs only against disposable CI PostgreSQL. No live provider is contacted.
-- Verifies capture posting, balanced journals, refund reservation/reversal, and idempotency.

truncate public.payment_events, public.payment_ledger_entries, public.payment_intents,
  public.order_item_fulfillment_history, public.order_status_history,
  public.order_items, public.orders, public.products, public.suppliers,
  public.profiles, auth.users cascade;

insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.profiles(id,role)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','customer');

insert into public.orders(id,customer_id,total_amount,status,payment_status)
values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',10,'pending','unpaid');

insert into public.payment_intents(
  id,order_id,customer_id,provider,environment,currency,amount_minor,idempotency_key,status,order_snapshot
) values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'tap','sandbox','SAR',1000,'ci-payment-0001','pending','{}'::jsonb
);

set role service_role;
select public.wisal_apply_tap_charge_event(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'ci-capture-event-001',
  'chg_CI123456',
  'ci-payment-0001',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  1000,'SAR','CAPTURED',repeat('a',64)
);
-- Replaying the same provider event must not create a second journal or collection.
select public.wisal_apply_tap_charge_event(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'ci-capture-event-001',
  'chg_CI123456',
  'ci-payment-0001',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  1000,'SAR','CAPTURED',repeat('a',64)
);
reset role;

-- A late CAPTURED callback after order progress, then a stale FAILED callback,
-- must not reset the order or post a duplicate capture journal.
update public.orders set status='shipped'
where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
set role service_role;
select public.wisal_apply_tap_charge_event(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'ci-capture-after-shipped-001',
  'chg_CI123456',
  'ci-payment-0001',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  1000,'SAR','CAPTURED',repeat('b',64)
);
select public.wisal_apply_tap_charge_event(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'ci-stale-failed-001',
  'chg_CI123456',
  'ci-payment-0001',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  1000,'SAR','FAILED',repeat('c',64)
);
reset role;

do $do$
begin
  if (select status from public.payment_intents where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 'captured' then
    raise exception 'Stale charge event downgraded captured payment';
  end if;
  if (select payment_status from public.orders where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 'paid' then
    raise exception 'Stale charge event downgraded paid order';
  end if;
  if (select count(*) from public.wisal_journal_entries where payment_intent_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 1 then
    raise exception 'Late capture event posted a duplicate journal';
  end if;
end;
$do$;


do $do$
begin
  if (select status from public.payment_intents where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 'captured' then
    raise exception 'Verified capture did not update payment intent';
  end if;
  if (select payment_status from public.orders where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 'paid' then
    raise exception 'Verified capture did not update order payment status';
  end if;
  if (select count(*) from public.wisal_journal_entries where payment_intent_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 1 then
    raise exception 'Capture replay created duplicate journal entries';
  end if;
  if (select count(*) from public.payment_ledger_entries where payment_intent_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 1 then
    raise exception 'Capture replay created duplicate payment ledger entries';
  end if;
  if exists (
    select 1 from public.wisal_journal_entries e
    join public.wisal_journal_lines l on l.journal_entry_id=e.id
    where e.payment_intent_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    group by e.id
    having sum(l.debit_minor) <> sum(l.credit_minor)
  ) then
    raise exception 'Capture journal is not balanced';
  end if;
end;
$do$;

set role service_role;
select public.wisal_reserve_tap_refund(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',400,'requested_by_customer','refund-ci-400-001'
);
select public.wisal_apply_tap_refund_event(
  (select id from public.payment_refunds where idempotency_key='refund-ci-400-001'),
  're_CI400','chg_CI123456',400,'SAR','REFUNDED','refund-ci-400-001'
);
-- Duplicate provider refund callback must reuse the same reversing journal.
select public.wisal_apply_tap_refund_event(
  (select id from public.payment_refunds where idempotency_key='refund-ci-400-001'),
  're_CI400','chg_CI123456',400,'SAR','REFUNDED','refund-ci-400-001'
);
reset role;

do $do$
begin
  if (select status from public.payment_intents where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 'partially_refunded' then
    raise exception 'Partial refund did not update payment intent';
  end if;
  if (select payment_status from public.orders where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 'partially_refunded' then
    raise exception 'Partial refund did not update order';
  end if;
  if (select count(*) from public.wisal_journal_entries where external_reference='tap-refund:re_CI400') <> 1 then
    raise exception 'Duplicate refund callback created duplicate reversal journal';
  end if;
end;
$do$;

set role service_role;
select public.wisal_apply_tap_charge_event(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'ci-capture-after-partial-001',
  'chg_CI123456',
  'ci-payment-0001',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  1000,'SAR','CAPTURED',repeat('d',64)
);
reset role;

do $do$
begin
  if (select status from public.payment_intents where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 'partially_refunded' then
    raise exception 'Late capture event downgraded partially refunded payment';
  end if;
  if (select payment_status from public.orders where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 'partially_refunded' then
    raise exception 'Late capture event downgraded partially refunded order';
  end if;
end;
$do$;

-- The reserved and completed refund total must never exceed the captured amount.
set role service_role;
do $do$
begin
  begin
    perform public.wisal_reserve_tap_refund(
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',700,'requested_by_customer','refund-ci-over-001'
    );
    raise exception 'Expected over-refund reservation to fail';
  exception when others then
    if sqlerrm = 'Expected over-refund reservation to fail' then raise; end if;
  end;
end;
$do$;
select public.wisal_reserve_tap_refund(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',600,'requested_by_customer','refund-ci-600-001'
);
select public.wisal_apply_tap_refund_event(
  (select id from public.payment_refunds where idempotency_key='refund-ci-600-001'),
  're_CI600','chg_CI123456',600,'SAR','REFUNDED','refund-ci-600-001'
);
reset role;

do $do$
begin
  if (select status from public.payment_intents where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 'refunded' then
    raise exception 'Full refund did not close payment intent';
  end if;
  if (select payment_status from public.orders where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 'refunded' then
    raise exception 'Full refund did not close order payment status';
  end if;
  if (select count(*) from public.wisal_journal_entries where payment_intent_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 3 then
    raise exception 'Expected one capture journal and two refund reversal journals';
  end if;
  if exists (
    select 1 from public.wisal_journal_entries e
    join public.wisal_journal_lines l on l.journal_entry_id=e.id
    where e.payment_intent_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    group by e.id
    having sum(l.debit_minor) <> sum(l.credit_minor)
  ) then
    raise exception 'One or more capture/refund journals are not balanced';
  end if;
end;
$do$;

set role service_role;
select public.wisal_apply_tap_charge_event(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'ci-capture-after-full-001',
  'chg_CI123456',
  'ci-payment-0001',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  1000,'SAR','CAPTURED',repeat('e',64)
);
reset role;

do $do$
begin
  if (select status from public.payment_intents where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 'refunded' then
    raise exception 'Late capture event downgraded fully refunded payment';
  end if;
  if (select payment_status from public.orders where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 'refunded' then
    raise exception 'Late capture event downgraded fully refunded order';
  end if;
  if (select count(*) from public.wisal_journal_entries where payment_intent_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') <> 3 then
    raise exception 'Late capture event created an extra journal after refund';
  end if;
  if has_function_privilege('service_role','public.wisal_apply_tap_charge_event_v1(uuid,text,text,text,uuid,bigint,text,text,text)','EXECUTE') then
    raise exception 'Legacy charge processor remains directly executable by service_role';
  end if;
  if not has_function_privilege('service_role','public.wisal_apply_tap_charge_event(uuid,text,text,text,uuid,bigint,text,text,text)','EXECUTE') then
    raise exception 'Guarded charge processor is not executable by service_role';
  end if;
end;
$do$;

-- Invalid journals are rejected and posted journal entries/lines are immutable.
set role service_role;
do $do$
begin
  begin
    perform public.wisal_post_balanced_journal(
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      'ci-invalid-journal-01','ci-invalid-ref-01',1000,'Invalid CI journal',
      jsonb_build_array(
        jsonb_build_object('account_code','1000','debit_minor',1000,'credit_minor',0,'line_memo','debit'),
        jsonb_build_object('account_code','1150','debit_minor',0,'credit_minor',999,'line_memo','credit')
      )
    );
    raise exception 'Expected unbalanced journal to fail';
  exception when others then
    if sqlerrm = 'Expected unbalanced journal to fail' then raise; end if;
  end;

  begin
    update public.wisal_journal_entries
    set memo='tampered'
    where external_reference='tap-capture:chg_CI123456';
    raise exception 'Expected immutable journal entry rejection';
  exception when others then
    if sqlerrm = 'Expected immutable journal entry rejection' then raise; end if;
  end;
end;
$do$;
reset role;

-- A genuine late capture against a cancelled order must be quarantined as disputed.
insert into auth.users(id) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
insert into public.profiles(id,role)
values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','customer');
insert into public.orders(id,customer_id,total_amount,status,payment_status)
values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',5,'cancelled','failed');
insert into public.payment_intents(
  id,order_id,customer_id,provider,environment,currency,amount_minor,idempotency_key,status,order_snapshot
) values (
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'tap','sandbox','SAR',500,'ci-payment-cancel-01','failed','{}'::jsonb
);

set role service_role;
select public.wisal_apply_tap_charge_event(
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'ci-cancelled-late-capture-01',
  'chg_CICancelled01',
  'ci-payment-cancel-01',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  500,'SAR','CAPTURED',repeat('f',64)
);
reset role;

do $do$
begin
  if (select status from public.payment_intents where id='ffffffff-ffff-4fff-8fff-ffffffffffff') <> 'disputed' then
    raise exception 'Late capture on cancelled order did not mark payment intent disputed';
  end if;
  if (select payment_status from public.orders where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd') <> 'disputed' then
    raise exception 'Late capture on cancelled order did not mark order payment disputed';
  end if;
  if (select status from public.orders where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd') <> 'cancelled' then
    raise exception 'Late capture unexpectedly reopened a cancelled order';
  end if;
  if (select count(*) from public.wisal_journal_entries where payment_intent_id='ffffffff-ffff-4fff-8fff-ffffffffffff') <> 1 then
    raise exception 'Late capture on cancelled order was not journaled for review';
  end if;
end;
$do$;

select 'PASS: sandbox capture, balanced journals, refund reservation/reversal, idempotency, and immutable journal' as result;


-- Refund snapshots and terminal outcomes cannot be rewritten or moved backwards.
set role service_role;
do $do$
begin
  begin
    update public.payment_refunds
    set status='pending'
    where idempotency_key='refund-ci-600-001';
    raise exception 'Expected completed refund state to be immutable';
  exception when others then
    if sqlerrm = 'Expected completed refund state to be immutable' then raise; end if;
  end;

  begin
    update public.payment_refunds
    set amount_minor=1
    where idempotency_key='refund-ci-600-001';
    raise exception 'Expected refund amount snapshot to be immutable';
  exception when others then
    if sqlerrm = 'Expected refund amount snapshot to be immutable' then raise; end if;
  end;
end;
$do$;
reset role;

do $do$
begin
  if has_function_privilege('anon','public.wisal_apply_tap_refund_event(uuid,text,text,bigint,text,text,text)','EXECUTE')
    or has_function_privilege('authenticated','public.wisal_apply_tap_refund_event(uuid,text,text,bigint,text,text,text)','EXECUTE') then
    raise exception 'Refund event RPC is exposed to public roles';
  end if;
  if not has_function_privilege('service_role','public.wisal_apply_tap_refund_event(uuid,text,text,bigint,text,text,text)','EXECUTE') then
    raise exception 'Refund event RPC is not executable by service_role';
  end if;
end;
$do$;

select 'PASS: refund state monotonicity and immutable refund snapshot' as result;
