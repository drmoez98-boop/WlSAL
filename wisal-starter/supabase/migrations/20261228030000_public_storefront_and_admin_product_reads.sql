-- Public storefront reads are restricted to customer-safe columns.
-- Internal supplier costs and WISAL pricing remain available only through an admin-only RPC.

GRANT SELECT (id, category_id, storefront_name, storefront_description, customer_price, stock, storefront_image_url, is_active, created_at)
ON TABLE public.products TO anon, authenticated;

GRANT SELECT (id, name, is_active)
ON TABLE public.categories TO anon, authenticated;

DROP POLICY IF EXISTS "Public can view priced active WISAL products" ON public.products;
CREATE POLICY "Public can view priced active WISAL products"
ON public.products
FOR SELECT
TO anon, authenticated
USING (is_active = true AND customer_price IS NOT NULL);

CREATE OR REPLACE FUNCTION public.wisal_admin_list_products()
RETURNS TABLE (
  id uuid,
  supplier_id uuid,
  name text,
  description text,
  price numeric,
  supplier_supply_price numeric,
  shipping_cost numeric,
  customs_cost numeric,
  other_costs numeric,
  wisal_margin numeric,
  customer_price numeric,
  storefront_name text,
  storefront_description text,
  storefront_image_url text,
  stock integer,
  is_active boolean,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'admin access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT p.id, p.supplier_id, p.name, p.description, p.price,
         p.supplier_supply_price, p.shipping_cost, p.customs_cost,
         p.other_costs, p.wisal_margin, p.customer_price,
         p.storefront_name, p.storefront_description, p.storefront_image_url,
         p.stock, p.is_active, p.created_at
  FROM public.products p
  ORDER BY p.created_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.wisal_admin_list_products() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.wisal_admin_list_products() TO authenticated;
