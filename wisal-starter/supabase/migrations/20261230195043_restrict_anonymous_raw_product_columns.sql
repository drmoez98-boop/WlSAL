-- Anonymous visitors must use the customer-safe storefront view.
-- Do not expose supplier-entered product names, descriptions, prices, or source images
-- through direct reads of the underlying products table.
REVOKE SELECT (supplier_id, name, description, price, image_url,
               supplier_supply_price, shipping_cost, customs_cost,
               other_costs, wisal_margin)
ON TABLE public.products FROM anon;

-- Keep only fields required by the customer-safe storefront view readable to anon.
GRANT SELECT (id, category_id, customer_price, stock,
              storefront_name, storefront_description, storefront_image_url,
              is_active, created_at)
ON TABLE public.products TO anon;

