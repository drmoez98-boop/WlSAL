-- Executed only against the disposable PostgreSQL service in GitHub Actions.
-- Proves admin/supplier status transitions and audit writes are atomic.

truncate public.order_item_fulfillment_history, public.order_status_history,
  public.order_items, public.orders, public.products, public.suppliers,
  public.profiles, auth.users cascade;

insert into auth.users(id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('44444444-4444-4444-8444-444444444444'),
  ('55555555-5555-4555-8555-555555555555'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('abababab-abab-4aba-8aba-abababababab');

insert into public.profiles(id, role) values
  ('11111111-1111-4111-8111-111111111111','customer'),
  ('44444444-4444-4444-8444-444444444444','admin'),
  ('55555555-5555-4555-8555-555555555555','supplier'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','supplier'),
  ('abababab-abab-4aba-8aba-abababababab','customer');

insert into public.suppliers(id, user_id, status)
values ('22222222-2222-4222-8222-222222222222',
        '55555555-5555-4555-8555-555555555555','approved'),
       ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','approved');

insert into public.products(id,supplier_id,is_active,customer_price,stock,storefront_name,name)
values ('33333333-3333-4333-8333-333333333333',
        '22222222-2222-4222-8222-222222222222',true,10,10,'Integration product','Integration product');

insert into public.products(id,supplier_id,is_active,customer_price,stock,storefront_name,name)
values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true,10,10,'Other supplier product','Other supplier product');

insert into public.orders(id,customer_id,total_amount,status,payment_status)
values
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','11111111-1111-4111-8111-111111111111',10,'pending','paid'),
  ('66666666-6666-4666-8666-666666666666','11111111-1111-4111-8111-111111111111',10,'pending','paid'),
  ('77777777-7777-4777-8777-777777777777','11111111-1111-4111-8111-111111111111',10,'pending','paid'),
  ('88888888-8888-4888-8888-888888888888','11111111-1111-4111-8111-111111111111',10,'pending','unpaid'),
  ('ffffffff-ffff-4fff-8fff-ffffffffffff','abababab-abab-4aba-8aba-abababababab',10,'pending','paid');

insert into public.order_items(id,order_id,product_id,supplier_id,quantity,unit_price,fulfillment_status)
values
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','dddddddd-dddd-4ddd-8ddd-dddddddddddd','cccccccc-cccc-4ccc-8ccc-cccccccccccc','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',1,10,'pending'),
  ('99999999-9999-4999-8999-999999999991','66666666-6666-4666-8666-666666666666','33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222',1,10,'pending'),
  ('99999999-9999-4999-8999-999999999992','77777777-7777-4777-8777-777777777777','33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222',1,10,'pending'),
  ('99999999-9999-4999-8999-999999999993','88888888-8888-4888-8888-888888888888','33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222',1,10,'pending'),
  ('99999999-9999-4999-8999-999999999994','ffffffff-ffff-4fff-8fff-ffffffffffff','33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222',1,10,'pending');

set role service_role;
select public.wisal_admin_update_order_status_atomic(
  '66666666-6666-4666-8666-666666666666',
  '44444444-4444-4444-8444-444444444444',
  'confirmed',
  'CI admin confirmation'
);
select public.wisal_supplier_update_fulfillment_atomic(
  '99999999-9999-4999-8999-999999999991',
  '55555555-5555-4555-8555-555555555555',
  'accepted'
);
reset role;

do $$
begin
  if (select status from public.orders where id='66666666-6666-4666-8666-666666666666') <> 'confirmed' then
    raise exception 'Admin status update was not persisted';
  end if;
  if (select count(*) from public.order_status_history where order_id='66666666-6666-4666-8666-666666666666' and to_status='confirmed') <> 1 then
    raise exception 'Admin status history was not persisted atomically';
  end if;
  if (select fulfillment_status from public.order_items where id='99999999-9999-4999-8999-999999999991') <> 'accepted' then
    raise exception 'Supplier fulfillment status was not persisted';
  end if;
  if (select count(*) from public.order_item_fulfillment_history where order_item_id='99999999-9999-4999-8999-999999999991' and to_status='accepted') <> 1 then
    raise exception 'Supplier fulfillment history was not persisted atomically';
  end if;
end;
$$;

-- A failure to append order history must roll back the order status update.
create or replace function public.wisal_test_reject_order_history_insert()
returns trigger language plpgsql as $$
begin
  raise exception 'intentional CI history-write failure';
end;
$$;
create trigger wisal_test_reject_order_history_insert
before insert on public.order_status_history
for each row execute function public.wisal_test_reject_order_history_insert();

set role service_role;
do $$
begin
  begin
    perform public.wisal_admin_update_order_status_atomic(
      '77777777-7777-4777-8777-777777777777',
      '44444444-4444-4444-8444-444444444444',
      'confirmed',
      'CI rollback probe'
    );
    raise exception 'Expected audit history insert failure was not raised';
  exception when others then
    if sqlerrm = 'Expected audit history insert failure was not raised' then raise; end if;
  end;
end;
$$;
reset role;

drop trigger wisal_test_reject_order_history_insert on public.order_status_history;
drop function public.wisal_test_reject_order_history_insert();

do $$
begin
  if (select status from public.orders where id='77777777-7777-4777-8777-777777777777') <> 'pending' then
    raise exception 'Order status was not rolled back after history insert failure';
  end if;
  if exists (select 1 from public.order_status_history where order_id='77777777-7777-4777-8777-777777777777') then
    raise exception 'History row unexpectedly persisted after failed transaction';
  end if;
end;
$$;

-- Supplier fulfillment is blocked for unpaid orders.
set role service_role;
do $$
begin
  begin
    perform public.wisal_supplier_update_fulfillment_atomic(
      '99999999-9999-4999-8999-999999999993',
      '55555555-5555-4555-8555-555555555555',
      'accepted'
    );
    raise exception 'Expected unpaid supplier fulfillment rejection was not raised';
  exception when others then
    if sqlerrm = 'Expected unpaid supplier fulfillment rejection was not raised' then raise; end if;
  end;
end;
$$;
reset role;

do $$
begin
  if (select fulfillment_status from public.order_items where id='99999999-9999-4999-8999-999999999993') <> 'pending' then
    raise exception 'Unpaid supplier fulfillment unexpectedly changed';
  end if;
  if exists (select 1 from public.order_item_fulfillment_history where order_item_id='99999999-9999-4999-8999-999999999993') then
    raise exception 'Unpaid supplier fulfillment history unexpectedly created';
  end if;
end;
$$;

-- Both audit tables reject UPDATE/DELETE, including service_role mutations.
set role service_role;
do $$
begin
  begin
    update public.order_status_history
    set note='tampered'
    where order_id='66666666-6666-4666-8666-666666666666';
    raise exception 'Expected immutable order history rejection was not raised';
  exception when others then
    if sqlerrm = 'Expected immutable order history rejection was not raised' then raise; end if;
  end;
  begin
    delete from public.order_item_fulfillment_history
    where order_item_id='99999999-9999-4999-8999-999999999991';
    raise exception 'Expected immutable fulfillment history rejection was not raised';
  exception when others then
    if sqlerrm = 'Expected immutable fulfillment history rejection was not raised' then raise; end if;
  end;
end;
$$;
reset role;


-- Exercise customer/supplier/admin RLS isolation with Supabase JWT identity claims.
-- The disposable fixture grants table access so the following assertions exercise RLS, not table ACL denial.
grant select on public.orders, public.order_items to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',false);
do $rls$
begin
  if (select count(*) from public.orders) <> 4 then
    raise exception 'Customer RLS did not isolate order list: uid=%, visible=%', auth.uid(), (select count(*) from public.orders);
  end if;
  if (select count(*) from public.order_items) <> 4 then
    raise exception 'Customer RLS did not isolate order lines: uid=%, visible=%', auth.uid(), (select count(*) from public.order_items);
  end if;
end;
$rls$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','55555555-5555-4555-8555-555555555555',false);
select set_config('request.jwt.claims','{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}',false);
do $rls$
begin
  if (select count(*) from public.orders) <> 0 then
    raise exception 'Supplier unexpectedly read customer order headers';
  end if;
  if (select count(*) from public.order_items) <> 3 then
    raise exception 'Supplier RLS did not isolate order lines to its own products';
  end if;
end;
$rls$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',false);
select set_config('request.jwt.claims','{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',false);
do $rls$
begin
  if (select count(*) from public.orders) <> 5 then
    raise exception 'Admin RLS did not expose the full operational order list';
  end if;
  if (select count(*) from public.order_items) <> 5 then
    raise exception 'Admin RLS did not expose all order lines';
  end if;
end;
$rls$;
reset role;
select set_config('request.jwt.claim.sub','',false);

-- Privileged RPCs must not be callable by browser roles.
do $authz$
begin
  if has_function_privilege('anon','public.wisal_admin_update_order_status_atomic(uuid,uuid,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.wisal_admin_update_order_status_atomic(uuid,uuid,text,text)','EXECUTE')
     or has_function_privilege('anon','public.wisal_supplier_update_fulfillment_atomic(uuid,uuid,text)','EXECUTE')
     or has_function_privilege('authenticated','public.wisal_supplier_update_fulfillment_atomic(uuid,uuid,text)','EXECUTE') then
    raise exception 'Privileged order RPC is executable by a browser role';
  end if;
  if not has_function_privilege('service_role','public.wisal_admin_update_order_status_atomic(uuid,uuid,text,text)','EXECUTE')
     or not has_function_privilege('service_role','public.wisal_supplier_update_fulfillment_atomic(uuid,uuid,text)','EXECUTE') then
    raise exception 'Service role is missing expected order RPC execution';
  end if;
end;
$authz$;

-- A service-role caller cannot use a customer profile as the asserted admin identity.
set role service_role;
do $authz$
begin
  begin
    perform public.wisal_admin_update_order_status_atomic(
      '77777777-7777-4777-8777-777777777777',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      'negative non-admin identity test'
    );
    raise exception 'Expected non-admin identity rejection was not raised';
  exception when others then
    if sqlerrm = 'Expected non-admin identity rejection was not raised' then raise; end if;
  end;

  begin
    perform public.wisal_supplier_update_fulfillment_atomic(
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      '55555555-5555-4555-8555-555555555555',
      'accepted'
    );
    raise exception 'Expected cross-supplier ownership rejection was not raised';
  exception when others then
    if sqlerrm = 'Expected cross-supplier ownership rejection was not raised' then raise; end if;
  end;

  begin
    perform public.wisal_supplier_update_fulfillment_atomic(
      '99999999-9999-4999-8999-999999999992',
      '11111111-1111-4111-8111-111111111111',
      'accepted'
    );
    raise exception 'Expected customer-as-supplier rejection was not raised';
  exception when others then
    if sqlerrm = 'Expected customer-as-supplier rejection was not raised' then raise; end if;
  end;
end;
$authz$;
reset role;

do $authz$
begin
  if (select status from public.orders where id='77777777-7777-4777-8777-777777777777') <> 'pending' then
    raise exception 'Non-admin identity unexpectedly changed order status';
  end if;
  if (select fulfillment_status from public.order_items where id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') <> 'pending' then
    raise exception 'Cross-supplier call unexpectedly changed another supplier line';
  end if;
  if (select fulfillment_status from public.order_items where id='99999999-9999-4999-8999-999999999992') <> 'pending' then
    raise exception 'Customer identity unexpectedly changed supplier fulfillment';
  end if;
end;
$authz$;

select 'PASS: atomic admin/supplier transitions, rollback, unpaid guard, and immutable audit history' as result;
