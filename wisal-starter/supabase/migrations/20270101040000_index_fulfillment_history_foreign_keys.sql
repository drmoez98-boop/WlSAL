-- Cover all foreign-key lookups on the private fulfillment audit table.
-- This is additive and safe for an empty or populated table.
create index if not exists order_item_fulfillment_history_order_id_idx
  on public.order_item_fulfillment_history(order_id);
create index if not exists order_item_fulfillment_history_supplier_id_idx
  on public.order_item_fulfillment_history(supplier_id);
create index if not exists order_item_fulfillment_history_actor_user_id_idx
  on public.order_item_fulfillment_history(actor_user_id);
