
-- Table for org-based invites (admin invites doctors, doctors invite patients)
CREATE TABLE public.org_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  user_type text NOT NULL DEFAULT 'professional',
  specialty text,
  crm_number text,
  phone text,
  token text NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by uuid NOT NULL,
  accepted_at timestamptz,
  accepted_user_id uuid,
  expires_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(email, user_type, org_id)
);

ALTER TABLE public.org_invites ENABLE ROW LEVEL SECURITY;

-- Org members can view invites for their org
CREATE POLICY "Org members can view org invites"
  ON public.org_invites FOR SELECT
  TO authenticated
  USING (
    public.is_org_member(auth.uid(), org_id)
    OR invited_by = auth.uid()
  );

-- Org admins/owners can create invites
CREATE POLICY "Org admins can create invites"
  ON public.org_invites FOR INSERT
  TO authenticated
  WITH CHECK (
    (org_id IS NOT NULL AND public.get_org_role(auth.uid(), org_id) IN ('owner', 'admin'))
    OR (user_type = 'patient' AND invited_by = auth.uid())
  );

-- Org admins can update invites (revoke)
CREATE POLICY "Org admins can update invites"
  ON public.org_invites FOR UPDATE
  TO authenticated
  USING (
    (org_id IS NOT NULL AND public.get_org_role(auth.uid(), org_id) IN ('owner', 'admin'))
    OR invited_by = auth.uid()
  );

-- Anyone can read invites by token (for acceptance flow)
CREATE POLICY "Anyone can read invite by token"
  ON public.org_invites FOR SELECT
  TO anon
  USING (true);

-- Update the auto_assign trigger to also handle org_invites
CREATE OR REPLACE FUNCTION public.auto_assign_user_type()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _email text;
  _invite record;
BEGIN
  SELECT email INTO _email FROM auth.users WHERE id = NEW.user_id;
  
  -- Check hardcoded assignments first
  IF _email = 'sergio.araujo@ufrn.br' THEN
    NEW.user_type := 'patient';
    RETURN NEW;
  ELSIF _email = 'posologia.tech@gmail.com' THEN
    NEW.user_type := 'professional';
    RETURN NEW;
  END IF;
  
  -- Check org_invites for pending invites
  SELECT * INTO _invite FROM public.org_invites
  WHERE email = _email AND is_active = true AND accepted_at IS NULL
  ORDER BY created_at DESC LIMIT 1;
  
  IF FOUND THEN
    NEW.user_type := _invite.user_type;
    
    -- Mark invite as accepted
    UPDATE public.org_invites
    SET accepted_at = now(), accepted_user_id = NEW.user_id
    WHERE id = _invite.id;
    
    -- If professional invite with org, add to org_members
    IF _invite.user_type = 'professional' AND _invite.org_id IS NOT NULL THEN
      INSERT INTO public.org_members (org_id, user_id, role)
      VALUES (_invite.org_id, NEW.user_id, 'professional')
      ON CONFLICT DO NOTHING;
    END IF;
    
    -- If professional, create health_professionals entry
    IF _invite.user_type = 'professional' THEN
      INSERT INTO public.health_professionals (user_id, full_name, specialty, crm_number, phone, email)
      VALUES (NEW.user_id, _invite.full_name, _invite.specialty, _invite.crm_number, _invite.phone, _invite.email)
      ON CONFLICT DO NOTHING;
    END IF;
    
    -- If patient invite, create patient record
    IF _invite.user_type = 'patient' THEN
      INSERT INTO public.patients (user_id, full_name)
      VALUES (NEW.user_id, _invite.full_name)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;
