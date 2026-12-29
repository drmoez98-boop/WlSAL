-- Improve joins and referential checks for order item relationships.
-- Safe additive indexes; no row data or ordering/payment behavior is changed.
CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_product_id
  ON public.order_items (product_id);

CREATE INDEX IF NOT EXISTS idx_order_items_supplier_id
  ON public.order_items (supplier_id);
