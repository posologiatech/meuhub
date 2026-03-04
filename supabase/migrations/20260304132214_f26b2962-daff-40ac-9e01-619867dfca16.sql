
-- Fix 1: Restrict site_settings SELECT to hide ai_api_keys from public
DROP POLICY IF EXISTS "Anyone can read site settings" ON public.site_settings;

CREATE POLICY "Public can read non-sensitive settings"
ON public.site_settings
FOR SELECT
USING (key != 'ai_api_keys');

CREATE POLICY "Admins can read all settings"
ON public.site_settings
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Fix 2: Create assign_first_admin function for admin bootstrap
CREATE OR REPLACE FUNCTION public.assign_first_admin(target_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM user_roles WHERE role = 'admin') THEN
    INSERT INTO user_roles (user_id, role)
    VALUES (target_user_id, 'admin');
  ELSE
    RAISE EXCEPTION 'An admin already exists. Use the admin panel to manage roles.';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.assign_first_admin TO authenticated;
