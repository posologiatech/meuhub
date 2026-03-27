-- Add user_type to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS user_type text DEFAULT 'patient' CHECK (user_type IN ('patient', 'professional', 'clinic_admin'));

-- Medical Records (prontuário eletrônico)
CREATE TABLE public.medical_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  professional_id uuid REFERENCES public.health_professionals(id) ON DELETE SET NULL,
  user_id uuid NOT NULL,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  record_type text NOT NULL DEFAULT 'consultation',
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  signed_at timestamptz,
  signature_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own medical_records" ON public.medical_records FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Professionals can read medical_records" ON public.medical_records FOR SELECT TO authenticated USING (professional_has_access(auth.uid(), patient_id));

-- Medical Record Templates
CREATE TABLE public.medical_record_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  specialty text DEFAULT '',
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.medical_record_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own templates" ON public.medical_record_templates FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Clinical Documents
CREATE TABLE public.clinical_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid REFERENCES public.medical_records(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  doc_type text NOT NULL DEFAULT 'atestado' CHECK (doc_type IN ('atestado', 'laudo', 'solicitacao_exame', 'receita', 'relatorio', 'encaminhamento')),
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  signed_at timestamptz,
  pdf_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.clinical_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own clinical_documents" ON public.clinical_documents FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Professionals can read clinical_documents" ON public.clinical_documents FOR SELECT TO authenticated USING (professional_has_access(auth.uid(), patient_id));

-- Medical Calculators Log
CREATE TABLE public.medical_calculators_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  calculator_type text NOT NULL,
  input_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.medical_calculators_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own calculator_logs" ON public.medical_calculators_log FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Patient Vaccines
CREATE TABLE public.patient_vaccines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  vaccine_name text NOT NULL,
  dose text DEFAULT '',
  applied_at date,
  source text DEFAULT 'public' CHECK (source IN ('public', 'private')),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.patient_vaccines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own vaccines" ON public.patient_vaccines FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Professionals can read vaccines" ON public.patient_vaccines FOR SELECT TO authenticated USING (professional_has_access(auth.uid(), patient_id));

-- Patient Tags
CREATE TABLE public.patient_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  label text NOT NULL,
  color text DEFAULT '#6366f1',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.patient_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own tags" ON public.patient_tags FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Waiting List
CREATE TABLE public.waiting_list (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  professional_id uuid REFERENCES public.health_professionals(id) ON DELETE SET NULL,
  user_id uuid NOT NULL,
  preferred_dates text DEFAULT '',
  notes text DEFAULT '',
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'scheduled', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.waiting_list ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own waiting_list" ON public.waiting_list FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Triggers for updated_at
CREATE TRIGGER update_medical_records_updated_at BEFORE UPDATE ON public.medical_records FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_medical_record_templates_updated_at BEFORE UPDATE ON public.medical_record_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();