
-- Create an organization for the clinic admin
INSERT INTO public.organizations (id, name, slug, plan)
VALUES ('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Clínica Posologia', 'clinica-posologia', 'clinic');

-- Add srfernandesaraujo@gmail.com as owner of the org
INSERT INTO public.org_members (org_id, user_id, role)
VALUES ('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'd9ce7a3f-ade8-4940-a451-b338162b6a2a', 'owner');

-- Update profile to clinic_admin
UPDATE public.profiles
SET user_type = 'clinic_admin', updated_at = now()
WHERE user_id = 'd9ce7a3f-ade8-4940-a451-b338162b6a2a';

-- Create a trigger to auto-assign roles for specific emails on profile creation
CREATE OR REPLACE FUNCTION public.auto_assign_user_type()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _email text;
BEGIN
  SELECT email INTO _email FROM auth.users WHERE id = NEW.user_id;
  
  IF _email = 'sergio.araujo@ufrn.br' THEN
    NEW.user_type := 'patient';
  ELSIF _email = 'posologia.tech@gmail.com' THEN
    NEW.user_type := 'professional';
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_assign_user_type
BEFORE INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.auto_assign_user_type();
