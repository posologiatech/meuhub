
-- 1) Remove anon SELECT on org_invites (was exposing PII to public)
DROP POLICY IF EXISTS "Anyone can read invite by token" ON public.org_invites;

-- 2) Server-side check (no PII leak): returns only boolean for a given email
CREATE OR REPLACE FUNCTION public.has_active_invite(_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_invites
    WHERE lower(email) = lower(_email)
      AND is_active = true
      AND accepted_at IS NULL
  )
$$;

REVOKE ALL ON FUNCTION public.has_active_invite(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_active_invite(text) TO anon, authenticated;

-- 3) Add missing UPDATE policy on health-files storage bucket
DROP POLICY IF EXISTS "Users can update own health files" ON storage.objects;
CREATE POLICY "Users can update own health files"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'health-files' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'health-files' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 4) Lock down SECURITY DEFINER functions from anon/public
REVOKE EXECUTE ON FUNCTION public.assign_first_admin(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_org_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_org_role(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.professional_has_access(uuid, uuid) FROM PUBLIC, anon;

-- Keep authenticated EXECUTE for helpers used by RLS policies
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_org_role(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.professional_has_access(uuid, uuid) TO authenticated;
