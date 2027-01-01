-- Supplier raw product fields must be read through the owner-scoped server API.
-- Customers and suppliers may use the privacy-safe storefront view, not raw supplier data.
revoke select (supplier_id, name, description, price, image_url)
on table public.products from authenticated;
revoke insert (category_id, description, image_url, is_active, name, price, stock, supplier_id)
on table public.products from authenticated;
