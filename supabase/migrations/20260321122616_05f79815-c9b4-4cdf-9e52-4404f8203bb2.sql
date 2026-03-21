
-- Share links for temporary patient data sharing
CREATE TABLE public.share_links (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  scope TEXT[] NOT NULL DEFAULT '{all}',
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  view_count INTEGER NOT NULL DEFAULT 0,
  max_views INTEGER DEFAULT NULL,
  label TEXT DEFAULT ''
);

ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own share_links" ON public.share_links FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own share_links" ON public.share_links FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own share_links" ON public.share_links FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own share_links" ON public.share_links FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX idx_share_links_token ON public.share_links(token);
CREATE INDEX idx_share_links_patient ON public.share_links(patient_id);

-- Access logs for audit trail
CREATE TABLE public.access_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  share_link_id UUID REFERENCES public.share_links(id) ON DELETE SET NULL,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  accessed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ip_address TEXT,
  user_agent TEXT,
  action TEXT NOT NULL DEFAULT 'view'
);

ALTER TABLE public.access_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own access_logs" ON public.access_logs FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.patients WHERE patients.id = access_logs.patient_id AND patients.user_id = auth.uid())
);

-- Organizations for multi-tenant
CREATE TABLE public.organizations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  logo_url TEXT,
  primary_color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  max_patients INTEGER DEFAULT 50,
  max_members INTEGER DEFAULT 5,
  plan TEXT NOT NULL DEFAULT 'clinic'
);

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- Org members
CREATE TYPE public.org_role AS ENUM ('owner', 'admin', 'professional', 'member');

CREATE TABLE public.org_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  role public.org_role NOT NULL DEFAULT 'member',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(org_id, user_id)
);

ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;

-- Security definer function for org membership check
CREATE OR REPLACE FUNCTION public.is_org_member(_user_id UUID, _org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_members
    WHERE user_id = _user_id AND org_id = _org_id
  )
$$;

CREATE OR REPLACE FUNCTION public.get_org_role(_user_id UUID, _org_id UUID)
RETURNS public.org_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.org_members
  WHERE user_id = _user_id AND org_id = _org_id
  LIMIT 1
$$;

-- RLS for organizations: members can read their orgs
CREATE POLICY "Members can read own orgs" ON public.organizations FOR SELECT TO authenticated USING (
  public.is_org_member(auth.uid(), id)
);
CREATE POLICY "Owners can update own orgs" ON public.organizations FOR UPDATE TO authenticated USING (
  public.get_org_role(auth.uid(), id) IN ('owner', 'admin')
);
CREATE POLICY "Anyone can create orgs" ON public.organizations FOR INSERT TO authenticated WITH CHECK (true);

-- RLS for org_members
CREATE POLICY "Members can read org members" ON public.org_members FOR SELECT TO authenticated USING (
  public.is_org_member(auth.uid(), org_id)
);
CREATE POLICY "Admins can insert org members" ON public.org_members FOR INSERT TO authenticated WITH CHECK (
  public.get_org_role(auth.uid(), org_id) IN ('owner', 'admin') OR NOT EXISTS (SELECT 1 FROM public.org_members WHERE org_id = org_members.org_id)
);
CREATE POLICY "Admins can update org members" ON public.org_members FOR UPDATE TO authenticated USING (
  public.get_org_role(auth.uid(), org_id) IN ('owner', 'admin')
);
CREATE POLICY "Admins can delete org members" ON public.org_members FOR DELETE TO authenticated USING (
  public.get_org_role(auth.uid(), org_id) IN ('owner', 'admin')
);

-- Allow service role to insert access logs
CREATE POLICY "Service role can insert access_logs" ON public.access_logs FOR INSERT TO service_role WITH CHECK (true);
-- Also allow anon for public share views
CREATE POLICY "Anon can insert access_logs" ON public.access_logs FOR INSERT TO anon WITH CHECK (true);
