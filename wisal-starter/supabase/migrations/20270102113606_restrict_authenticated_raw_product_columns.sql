-- Supplier raw product fields must be read through the owner-scoped server API.
-- Customers and suppliers may use the privacy-safe storefront view, not raw supplier data.
revoke select (supplier_id, name, description, price, image_url)
on table public.products from authenticated;
revoke insert (category_id, description, image_url, is_active, name, price, stock, supplier_id)
on table public.products from authenticated;

-- Remove any legacy table-wide grants before restoring only the columns required
-- by the security-invoker storefront view. Column-level REVOKE alone cannot
-- override a table-level SELECT or INSERT grant.
revoke select, insert on table public.products from authenticated;

grant select (
  id, category_id, customer_price, stock,
  storefront_name, storefront_description, storefront_image_url,
  is_active, created_at
) on table public.products to authenticated;
