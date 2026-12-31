-- Prevent public signup metadata from assigning privileged account roles.
-- Supplier and admin identities must be provisioned through trusted workflows.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$function$;
