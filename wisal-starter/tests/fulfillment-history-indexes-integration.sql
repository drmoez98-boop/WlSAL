do $$
declare
  required text[] := array[
    'order_item_fulfillment_history_order_id_idx',
    'order_item_fulfillment_history_supplier_id_idx',
    'order_item_fulfillment_history_actor_user_id_idx'
  ];
  missing text[];
begin
  select array_agg(name) into missing
  from unnest(required) as name
  where to_regclass('public.' || name) is null;
  if missing is not null then
    raise exception 'Missing fulfillment history indexes: %', array_to_string(missing, ', ');
  end if;
end;
$$;
