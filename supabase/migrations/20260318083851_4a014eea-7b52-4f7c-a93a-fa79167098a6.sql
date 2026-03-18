
-- ============================================
-- HealthCenter Module — Phase 1 Tables
-- ============================================

-- 1. patients
CREATE TABLE public.patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  full_name text NOT NULL,
  birth_date date,
  gender text,
  blood_type text,
  allergies text DEFAULT '',
  chronic_conditions text DEFAULT '',
  emergency_contact text DEFAULT '',
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own patients" ON public.patients FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own patients" ON public.patients FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own patients" ON public.patients FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own patients" ON public.patients FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_patients_updated_at BEFORE UPDATE ON public.patients FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 2. health_professionals
CREATE TABLE public.health_professionals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  full_name text NOT NULL,
  specialty text DEFAULT '',
  crm_number text DEFAULT '',
  phone text DEFAULT '',
  email text DEFAULT '',
  clinic_name text DEFAULT '',
  clinic_address text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.health_professionals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own professionals" ON public.health_professionals FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own professionals" ON public.health_professionals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own professionals" ON public.health_professionals FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own professionals" ON public.health_professionals FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_health_professionals_updated_at BEFORE UPDATE ON public.health_professionals FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 3. appointments
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE NOT NULL,
  professional_id uuid REFERENCES public.health_professionals(id) ON DELETE SET NULL,
  date_time timestamptz NOT NULL,
  clinic_name text DEFAULT '',
  clinic_address text DEFAULT '',
  clinic_phone text DEFAULT '',
  chief_complaint text DEFAULT '',
  notes text DEFAULT '',
  status text NOT NULL DEFAULT 'scheduled',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own appointments" ON public.appointments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own appointments" ON public.appointments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own appointments" ON public.appointments FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own appointments" ON public.appointments FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_appointments_updated_at BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 4. lab_exams
CREATE TABLE public.lab_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE NOT NULL,
  professional_id uuid REFERENCES public.health_professionals(id) ON DELETE SET NULL,
  exam_date date NOT NULL DEFAULT CURRENT_DATE,
  file_url text,
  file_type text DEFAULT '',
  exam_type text DEFAULT 'blood',
  ai_raw_extraction jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lab_exams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own lab_exams" ON public.lab_exams FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own lab_exams" ON public.lab_exams FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own lab_exams" ON public.lab_exams FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own lab_exams" ON public.lab_exams FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 5. lab_results
CREATE TABLE public.lab_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES public.lab_exams(id) ON DELETE CASCADE NOT NULL,
  parameter_name text NOT NULL,
  value numeric,
  unit text DEFAULT '',
  reference_min numeric,
  reference_max numeric,
  status text DEFAULT 'normal',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lab_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own lab_results" ON public.lab_results FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.lab_exams WHERE lab_exams.id = lab_results.exam_id AND lab_exams.user_id = auth.uid()));
CREATE POLICY "Users can insert own lab_results" ON public.lab_results FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.lab_exams WHERE lab_exams.id = lab_results.exam_id AND lab_exams.user_id = auth.uid()));
CREATE POLICY "Users can delete own lab_results" ON public.lab_results FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.lab_exams WHERE lab_exams.id = lab_results.exam_id AND lab_exams.user_id = auth.uid()));

-- 6. imaging_exams
CREATE TABLE public.imaging_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE NOT NULL,
  professional_id uuid REFERENCES public.health_professionals(id) ON DELETE SET NULL,
  exam_date date NOT NULL DEFAULT CURRENT_DATE,
  modality text NOT NULL DEFAULT 'RX',
  body_region text DEFAULT '',
  file_url text,
  report_text text DEFAULT '',
  ai_findings jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.imaging_exams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own imaging_exams" ON public.imaging_exams FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own imaging_exams" ON public.imaging_exams FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own imaging_exams" ON public.imaging_exams FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own imaging_exams" ON public.imaging_exams FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 7. prescriptions
CREATE TABLE public.prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE NOT NULL,
  professional_id uuid REFERENCES public.health_professionals(id) ON DELETE SET NULL,
  prescription_date date NOT NULL DEFAULT CURRENT_DATE,
  file_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own prescriptions" ON public.prescriptions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own prescriptions" ON public.prescriptions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own prescriptions" ON public.prescriptions FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own prescriptions" ON public.prescriptions FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 8. prescription_items
CREATE TABLE public.prescription_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id uuid REFERENCES public.prescriptions(id) ON DELETE CASCADE NOT NULL,
  medication_name text NOT NULL,
  dosage text DEFAULT '',
  frequency text DEFAULT '',
  duration text DEFAULT '',
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.prescription_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own prescription_items" ON public.prescription_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.prescriptions WHERE prescriptions.id = prescription_items.prescription_id AND prescriptions.user_id = auth.uid()));
CREATE POLICY "Users can insert own prescription_items" ON public.prescription_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.prescriptions WHERE prescriptions.id = prescription_items.prescription_id AND prescriptions.user_id = auth.uid()));
CREATE POLICY "Users can delete own prescription_items" ON public.prescription_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.prescriptions WHERE prescriptions.id = prescription_items.prescription_id AND prescriptions.user_id = auth.uid()));

-- 9. Storage bucket for health files (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('health-files', 'health-files', false)
ON CONFLICT (id) DO NOTHING;

-- Authenticated users can read their own files
CREATE POLICY "Users can read own health files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'health-files' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Authenticated users can upload their own files
CREATE POLICY "Users can upload own health files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'health-files' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Authenticated users can delete their own files
CREATE POLICY "Users can delete own health files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'health-files' AND (storage.foldername(name))[1] = auth.uid()::text);
