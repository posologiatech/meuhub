-- Hospital: Units
CREATE TABLE public.hospital_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  address text DEFAULT '',
  phone text DEFAULT '',
  unit_type text NOT NULL DEFAULT 'hospital',
  is_active boolean NOT NULL DEFAULT true,
  total_beds integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.hospital_units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Org members can read units" ON public.hospital_units FOR SELECT TO authenticated USING (is_org_member(auth.uid(), org_id));
CREATE POLICY "Org admins can manage units" ON public.hospital_units FOR ALL TO authenticated USING (get_org_role(auth.uid(), org_id) IN ('owner','admin')) WITH CHECK (get_org_role(auth.uid(), org_id) IN ('owner','admin'));

-- Hospital: Beds
CREATE TABLE public.beds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  bed_number text NOT NULL,
  ward text DEFAULT '',
  bed_type text NOT NULL DEFAULT 'standard',
  status text NOT NULL DEFAULT 'available',
  patient_id uuid REFERENCES public.patients(id),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.beds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Org members can read beds" ON public.beds FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM hospital_units hu WHERE hu.id = beds.unit_id AND is_org_member(auth.uid(), hu.org_id)));
CREATE POLICY "Org admins can manage beds" ON public.beds FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM hospital_units hu WHERE hu.id = beds.unit_id AND get_org_role(auth.uid(), hu.org_id) IN ('owner','admin'))) WITH CHECK (EXISTS (SELECT 1 FROM hospital_units hu WHERE hu.id = beds.unit_id AND get_org_role(auth.uid(), hu.org_id) IN ('owner','admin')));

-- Hospital: Admissions
CREATE TABLE public.admissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  bed_id uuid REFERENCES public.beds(id),
  patient_id uuid NOT NULL REFERENCES public.patients(id),
  admitted_at timestamptz NOT NULL DEFAULT now(),
  discharged_at timestamptz,
  diagnosis text DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.admissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Org members can read admissions" ON public.admissions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM hospital_units hu WHERE hu.id = admissions.unit_id AND is_org_member(auth.uid(), hu.org_id)));
CREATE POLICY "Org admins can manage admissions" ON public.admissions FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM hospital_units hu WHERE hu.id = admissions.unit_id AND get_org_role(auth.uid(), hu.org_id) IN ('owner','admin'))) WITH CHECK (EXISTS (SELECT 1 FROM hospital_units hu WHERE hu.id = admissions.unit_id AND get_org_role(auth.uid(), hu.org_id) IN ('owner','admin')));

-- Insurer: Beneficiaries
CREATE TABLE public.beneficiaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  cpf text DEFAULT '',
  birth_date date,
  plan_name text DEFAULT '',
  card_number text DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.beneficiaries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Org members can read beneficiaries" ON public.beneficiaries FOR SELECT TO authenticated USING (is_org_member(auth.uid(), org_id));
CREATE POLICY "Org admins can manage beneficiaries" ON public.beneficiaries FOR ALL TO authenticated USING (get_org_role(auth.uid(), org_id) IN ('owner','admin')) WITH CHECK (get_org_role(auth.uid(), org_id) IN ('owner','admin'));

-- Insurer: TISS Authorizations
CREATE TABLE public.tiss_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  beneficiary_id uuid REFERENCES public.beneficiaries(id),
  procedure_code text NOT NULL,
  procedure_name text NOT NULL,
  provider_name text DEFAULT '',
  requested_at timestamptz NOT NULL DEFAULT now(),
  authorized_at timestamptz,
  denied_at timestamptz,
  status text NOT NULL DEFAULT 'pending',
  guide_number text DEFAULT '',
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tiss_authorizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Org members can read tiss_auth" ON public.tiss_authorizations FOR SELECT TO authenticated USING (is_org_member(auth.uid(), org_id));
CREATE POLICY "Org admins can manage tiss_auth" ON public.tiss_authorizations FOR ALL TO authenticated USING (get_org_role(auth.uid(), org_id) IN ('owner','admin')) WITH CHECK (get_org_role(auth.uid(), org_id) IN ('owner','admin'));

-- Insurer: Audit Records
CREATE TABLE public.audit_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  tiss_authorization_id uuid REFERENCES public.tiss_authorizations(id),
  audit_type text NOT NULL DEFAULT 'review',
  billed_amount numeric DEFAULT 0,
  approved_amount numeric DEFAULT 0,
  glosa_amount numeric DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  auditor_notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Org members can read audit_records" ON public.audit_records FOR SELECT TO authenticated USING (is_org_member(auth.uid(), org_id));
CREATE POLICY "Org admins can manage audit_records" ON public.audit_records FOR ALL TO authenticated USING (get_org_role(auth.uid(), org_id) IN ('owner','admin')) WITH CHECK (get_org_role(auth.uid(), org_id) IN ('owner','admin'));

-- Insurer: Provider Network
CREATE TABLE public.provider_network (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  provider_name text NOT NULL,
  provider_type text NOT NULL DEFAULT 'clinic',
  specialty text DEFAULT '',
  city text DEFAULT '',
  state text DEFAULT '',
  phone text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  contract_start date,
  contract_end date,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.provider_network ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Org members can read provider_network" ON public.provider_network FOR SELECT TO authenticated USING (is_org_member(auth.uid(), org_id));
CREATE POLICY "Org admins can manage provider_network" ON public.provider_network FOR ALL TO authenticated USING (get_org_role(auth.uid(), org_id) IN ('owner','admin')) WITH CHECK (get_org_role(auth.uid(), org_id) IN ('owner','admin'));