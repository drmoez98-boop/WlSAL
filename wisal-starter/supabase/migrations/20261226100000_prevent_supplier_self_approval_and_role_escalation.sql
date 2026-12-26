-- WISAL security guards: prevent self-approval and self-role escalation.
-- Additive migration. Does not alter existing supplier/product data.

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  caller_is_admin boolean := false;
BEGIN
  -- Trusted server-side operations and SQL migrations have no end-user JWT.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
    INTO caller_is_admin;

    IF NOT caller_is_admin THEN
      RAISE EXCEPTION 'Only a WISAL administrator can change account roles.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_supplier_self_approval()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  caller_is_admin boolean := false;
BEGIN
  -- Trusted server-side operations and SQL migrations have no end-user JWT.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
    INTO caller_is_admin;

    IF NOT caller_is_admin THEN
      RAISE EXCEPTION 'Only a WISAL administrator can change supplier approval status.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_profile_role_escalation
  ON public.profiles;
CREATE TRIGGER prevent_profile_role_escalation
  BEFORE UPDATE OF role ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_role_escalation();

DROP TRIGGER IF EXISTS prevent_supplier_self_approval
  ON public.suppliers;
CREATE TRIGGER prevent_supplier_self_approval
  BEFORE UPDATE OF status ON public.suppliers
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_supplier_self_approval();

-- Trigger functions are not intended to be called directly by API clients.
REVOKE ALL ON FUNCTION public.prevent_profile_role_escalation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_supplier_self_approval() FROM PUBLIC, anon, authenticated;
