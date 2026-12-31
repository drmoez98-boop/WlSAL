
REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (full_name, phone) ON TABLE public.profiles TO authenticated;

REVOKE UPDATE ON TABLE public.suppliers FROM authenticated;
GRANT UPDATE (store_name, description, phone, city, country) ON TABLE public.suppliers TO authenticated;
