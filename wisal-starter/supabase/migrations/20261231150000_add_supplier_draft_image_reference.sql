-- Store the supplier's private draft image path separately from customer-facing image URLs.
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS draft_image_path text;

DROP FUNCTION IF EXISTS public.wisal_admin_list_products();

CREATE FUNCTION public.wisal_admin_list_products()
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
  draft_image_path text,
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
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'admin access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    p.id, p.supplier_id, p.name, p.description, p.price,
    p.supplier_supply_price, p.shipping_cost, p.customs_cost,
    p.other_costs, p.wisal_margin, p.customer_price,
    p.storefront_name, p.storefront_description, p.storefront_image_url,
    p.draft_image_path, p.stock, p.is_active, p.created_at
  FROM public.products p
  ORDER BY p.created_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.wisal_admin_list_products() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.wisal_admin_list_products() TO authenticated;
