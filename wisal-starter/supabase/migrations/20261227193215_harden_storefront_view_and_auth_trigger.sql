
ALTER VIEW public.wisal_storefront_products SET (security_invoker = true);
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
