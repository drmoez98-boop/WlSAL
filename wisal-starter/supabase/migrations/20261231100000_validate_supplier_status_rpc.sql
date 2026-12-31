-- Reject NULL supplier review states at the privileged RPC boundary.
-- The suppliers.status column is nullable, so NOT IN alone does not reject NULL.
CREATE OR REPLACE FUNCTION public.admin_update_supplier_status(
  p_supplier_id uuid,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'invalid supplier status' USING ERRCODE = '22023';
  END IF;

  UPDATE public.suppliers
  SET status = p_status
  WHERE id = p_supplier_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'supplier not found' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

-- Preserve the existing least-privilege RPC grants.
REVOKE ALL ON FUNCTION public.admin_update_supplier_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_supplier_status(uuid, text) TO authenticated;
