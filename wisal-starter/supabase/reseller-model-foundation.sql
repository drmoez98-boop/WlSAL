-- WISAL reseller-model foundation (additive migration)
-- IMPORTANT: This file is a reviewed draft for the WISAL project.
-- It is NOT applied to Supabase by committing it to GitHub.
-- Apply only after confirming the live table definitions and taking a backup.

-- Product sourcing data is internal to WISAL and must never be exposed by public queries.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS supplier_cost numeric(12,2),
  ADD COLUMN IF NOT EXISTS supplier_sku text,
  ADD COLUMN IF NOT EXISTS supplier_product_url text,
  ADD COLUMN IF NOT EXISTS sourcing_country text,
  ADD COLUMN IF NOT EXISTS estimated_shipping_cost numeric(12,2),
  ADD COLUMN IF NOT EXISTS estimated_delivery_days integer,
  ADD COLUMN IF NOT EXISTS availability_checked_at timestamptz;

DO $ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_supplier_cost_nonnegative' AND conrelid = 'public.products'::regclass) THEN
    ALTER TABLE public.products ADD CONSTRAINT products_supplier_cost_nonnegative CHECK (supplier_cost IS NULL OR supplier_cost >= 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_estimated_shipping_nonnegative' AND conrelid = 'public.products'::regclass) THEN
    ALTER TABLE public.products ADD CONSTRAINT products_estimated_shipping_nonnegative CHECK (estimated_shipping_cost IS NULL OR estimated_shipping_cost >= 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_estimated_delivery_days_nonnegative' AND conrelid = 'public.products'::regclass) THEN
    ALTER TABLE public.products ADD CONSTRAINT products_estimated_delivery_days_nonnegative CHECK (estimated_delivery_days IS NULL OR estimated_delivery_days >= 0) NOT VALID;
  END IF;
END $;

-- Snapshot the commercial terms used when the customer places an order.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS fulfillment_status text NOT NULL DEFAULT 'awaiting_payment',
  ADD COLUMN IF NOT EXISTS items_subtotal numeric(12,2),
  ADD COLUMN IF NOT EXISTS shipping_total numeric(12,2),
  ADD COLUMN IF NOT EXISTS tax_total numeric(12,2),
  ADD COLUMN IF NOT EXISTS grand_total numeric(12,2),
  ADD COLUMN IF NOT EXISTS shipping_country text,
  ADD COLUMN IF NOT EXISTS shipping_address jsonb,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS refunded_at timestamptz;

DO $ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_payment_status_allowed' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_payment_status_allowed CHECK (payment_status IN ('unpaid','pending','paid','failed','partially_refunded','refunded')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_fulfillment_status_allowed' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_fulfillment_status_allowed CHECK (fulfillment_status IN ('awaiting_payment','paid','checking_availability','supplier_order_placed','shipped','delivered','cancelled','refund_pending','refunded')) NOT VALID;
  END IF;
END $;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS supplier_id_at_order uuid REFERENCES public.suppliers(id),
  ADD COLUMN IF NOT EXISTS supplier_cost_at_order numeric(12,2),
  ADD COLUMN IF NOT EXISTS selling_price_at_order numeric(12,2);

DO $ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_items_supplier_cost_nonnegative' AND conrelid = 'public.order_items'::regclass) THEN
    ALTER TABLE public.order_items ADD CONSTRAINT order_items_supplier_cost_nonnegative CHECK (supplier_cost_at_order IS NULL OR supplier_cost_at_order >= 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_items_selling_price_nonnegative' AND conrelid = 'public.order_items'::regclass) THEN
    ALTER TABLE public.order_items ADD CONSTRAINT order_items_selling_price_nonnegative CHECK (selling_price_at_order IS NULL OR selling_price_at_order >= 0) NOT VALID;
  END IF;
END $;

-- One internal purchase order per supplier per customer order.
CREATE TABLE IF NOT EXISTS public.supplier_purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','ready_to_send','sent_to_supplier','accepted','rejected','partially_fulfilled','shipped','delivered','cancelled')),
  currency_code text NOT NULL DEFAULT 'USD',
  supplier_total numeric(12,2),
  shipping_cost numeric(12,2),
  supplier_reference text,
  tracking_number text,
  tracking_url text,
  shipping_provider text,
  notes_internal text,
  sent_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.supplier_purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_purchase_order_id uuid NOT NULL REFERENCES public.supplier_purchase_orders(id) ON DELETE CASCADE,
  order_item_id uuid REFERENCES public.order_items(id) ON DELETE SET NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name_snapshot text NOT NULL,
  supplier_sku text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_cost numeric(12,2) NOT NULL CHECK (unit_cost >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Internal event trail for payment, sourcing, shipment, cancellation and refunds.
CREATE TABLE IF NOT EXISTS public.order_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  from_status text,
  to_status text,
  note_internal text,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supplier_purchase_orders_order_id
  ON public.supplier_purchase_orders(order_id);
CREATE INDEX IF NOT EXISTS idx_supplier_purchase_orders_supplier_id
  ON public.supplier_purchase_orders(supplier_id);
CREATE INDEX IF NOT EXISTS idx_supplier_purchase_order_items_po_id
  ON public.supplier_purchase_order_items(supplier_purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_events_order_id_created
  ON public.order_status_events(order_id, created_at DESC);

-- Internal tables: deny public/anonymous access; admin-only access is added below.
ALTER TABLE public.supplier_purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "WISAL admins manage supplier purchase orders" ON public.supplier_purchase_orders;
CREATE POLICY "WISAL admins manage supplier purchase orders"
ON public.supplier_purchase_orders FOR ALL TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.profiles p
  WHERE p.id = auth.uid() AND p.role = 'admin'
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.profiles p
  WHERE p.id = auth.uid() AND p.role = 'admin'
));

DROP POLICY IF EXISTS "WISAL admins manage supplier purchase order items" ON public.supplier_purchase_order_items;
CREATE POLICY "WISAL admins manage supplier purchase order items"
ON public.supplier_purchase_order_items FOR ALL TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.profiles p
  WHERE p.id = auth.uid() AND p.role = 'admin'
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.profiles p
  WHERE p.id = auth.uid() AND p.role = 'admin'
));

DROP POLICY IF EXISTS "WISAL admins manage order status events" ON public.order_status_events;
CREATE POLICY "WISAL admins manage order status events"
ON public.order_status_events FOR ALL TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.profiles p
  WHERE p.id = auth.uid() AND p.role = 'admin'
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.profiles p
  WHERE p.id = auth.uid() AND p.role = 'admin'
));

-- Do not add supplier/customer access policies here until the checkout identity,
-- order ownership column and payment-provider callback flow are confirmed.
-- Never expose supplier_cost, supplier_id_at_order, or internal purchase orders
-- through public storefront queries.
