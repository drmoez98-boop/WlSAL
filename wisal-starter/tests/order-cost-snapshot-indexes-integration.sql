do $$
declare
  missing text[];
begin
  select array_agg(expected.name order by expected.name)
    into missing
  from (values
    ('wisal_order_item_cost_snapshots_order_id_idx'),
    ('wisal_order_item_cost_snapshots_product_id_idx'),
    ('wisal_order_item_cost_snapshots_supplier_id_idx')
  ) as expected(name)
  where to_regclass('public.' || expected.name) is null;

  if missing is not null then
    raise exception 'Missing order cost snapshot indexes: %', array_to_string(missing, ', ');
  end if;
end;
$$;
