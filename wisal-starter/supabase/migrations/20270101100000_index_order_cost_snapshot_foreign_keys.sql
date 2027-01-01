-- Cover every foreign-key lookup on immutable internal cost snapshots.
-- The order_item_id primary key already provides its own index.
create index if not exists wisal_order_item_cost_snapshots_order_id_idx
  on public.wisal_order_item_cost_snapshots(order_id);

create index if not exists wisal_order_item_cost_snapshots_product_id_idx
  on public.wisal_order_item_cost_snapshots(product_id);

create index if not exists wisal_order_item_cost_snapshots_supplier_id_idx
  on public.wisal_order_item_cost_snapshots(supplier_id);
