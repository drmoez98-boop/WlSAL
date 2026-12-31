-- Disposable PostgreSQL integration test for private immutable order cost snapshots.
do $do$
declare v_count integer; v_total numeric(12,2);
begin
  select count(*), coalesce(sum(supplier_supply_price + shipping_cost + customs_cost + other_costs + wisal_margin),0)
  into v_count, v_total
  from public.wisal_order_item_cost_snapshots
  where order_id = (select id from public.orders limit 1);
  if v_count <> 1 then raise exception 'Expected one private cost snapshot; found %', v_count; end if;
  if v_total <> 10.00 then raise exception 'Cost allocation mismatch: expected 10.00, got %', v_total; end if;
  if exists (select 1 from public.wisal_order_item_cost_snapshots where customer_price <> 10.00 or currency <> 'SAR' or snapshot_version <> 1) then
    raise exception 'Snapshot customer price/currency/version mismatch';
  end if;
end;
$do$;
do $do$
begin
  begin
    update public.wisal_order_item_cost_snapshots set wisal_margin=999
    where order_id=(select id from public.orders limit 1);
    raise exception 'Expected cost snapshot update rejection';
  exception when others then if sqlerrm='Expected cost snapshot update rejection' then raise; end if;
  end;
  begin
    delete from public.wisal_order_item_cost_snapshots
    where order_id=(select id from public.orders limit 1);
    raise exception 'Expected cost snapshot delete rejection';
  exception when others then if sqlerrm='Expected cost snapshot delete rejection' then raise; end if;
  end;
end;
$do$;
select 'PASS: checkout cost snapshot persisted and immutable' as result;
