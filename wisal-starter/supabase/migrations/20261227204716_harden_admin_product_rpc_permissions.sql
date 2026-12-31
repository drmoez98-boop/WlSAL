-- Keep privileged SECURITY DEFINER RPCs callable only by authenticated users.
-- Each function independently checks the caller's admin role.
REVOKE ALL ON FUNCTION public.admin_update_supplier_status(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wisal_admin_save_product(uuid, numeric, numeric, numeric, numeric, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wisal_admin_set_product_active(uuid, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_update_supplier_status(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wisal_admin_save_product(uuid, numeric, numeric, numeric, numeric, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wisal_admin_set_product_active(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.wisal_admin_save_product(
  p_product_id uuid, p_shipping_cost numeric, p_customs_cost numeric,
  p_other_costs numeric, p_wisal_margin numeric, p_storefront_name text,
  p_storefront_description text, p_storefront_image_url text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'admin access required' USING ERRCODE = '42501';
  END IF;
  IF p_shipping_cost IS NULL OR p_customs_cost IS NULL OR p_other_costs IS NULL OR p_wisal_margin IS NULL
     OR p_shipping_cost < 0 OR p_customs_cost < 0 OR p_other_costs < 0 OR p_wisal_margin < 0
     OR p_storefront_name IS NULL OR btrim(p_storefront_name) = '' THEN
    RAISE EXCEPTION 'invalid pricing or storefront fields' USING ERRCODE = '22023';
  END IF;
  UPDATE public.products
  SET shipping_cost = p_shipping_cost,
      customs_cost = p_customs_cost,
      other_costs = p_other_costs,
      wisal_margin = p_wisal_margin,
      customer_price = round(supplier_supply_price + p_shipping_cost + p_customs_cost + p_other_costs + p_wisal_margin, 2),
      storefront_name = btrim(p_storefront_name),
      storefront_description = NULLIF(btrim(p_storefront_description), ''),
      storefront_image_url = NULLIF(btrim(p_storefront_image_url), '')
  WHERE id = p_product_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'product not found' USING ERRCODE = 'P0002'; END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.wisal_admin_set_product_active(p_product_id uuid, p_is_active boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'admin access required' USING ERRCODE = '42501';
  END IF;
  IF p_is_active IS NULL THEN
    RAISE EXCEPTION 'invalid active flag' USING ERRCODE = '22023';
  END IF;
  IF p_is_active AND NOT EXISTS (
    SELECT 1 FROM public.products WHERE id = p_product_id AND customer_price IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'set customer price before publishing';
  END IF;
  UPDATE public.products SET is_active = p_is_active WHERE id = p_product_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'product not found' USING ERRCODE = 'P0002'; END IF;
END;
$function$;

