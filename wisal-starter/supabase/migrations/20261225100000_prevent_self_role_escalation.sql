-- WISAL security hardening: prevent users from changing their own role.
-- Safe to apply independently; does not alter existing roles or supplier data.
-- Admin role assignment remains an explicit trusted database operation.

CREATE OR REPLACE FUNCTION public.wisal_prevent_self_role_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND auth.uid() = OLD.id
     AND NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'profile role cannot be changed by its owner';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS wisal_prevent_self_role_change ON public.profiles;

CREATE TRIGGER wisal_prevent_self_role_change
BEFORE UPDATE OF role ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.wisal_prevent_self_role_change();
