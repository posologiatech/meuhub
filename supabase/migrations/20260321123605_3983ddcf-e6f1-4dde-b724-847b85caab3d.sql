-- ==============================================
-- FASE 2: Portal do Profissional + Alertas
-- ==============================================

-- 1. Tabela para acesso de profissionais a pacientes
CREATE TABLE public.professional_patient_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  granted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope text[] NOT NULL DEFAULT '{all}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(professional_user_id, patient_id)
);

ALTER TABLE public.professional_patient_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Grantors can manage access"
ON public.professional_patient_access FOR ALL TO authenticated
USING (auth.uid() = granted_by)
WITH CHECK (auth.uid() = granted_by);

CREATE POLICY "Professionals can read own access"
ON public.professional_patient_access FOR SELECT TO authenticated
USING (auth.uid() = professional_user_id AND is_active = true);

-- 2. Anotações privadas do profissional sobre pacientes
CREATE TABLE public.professional_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.professional_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Professionals can manage own notes"
ON public.professional_notes FOR ALL TO authenticated
USING (auth.uid() = professional_user_id)
WITH CHECK (auth.uid() = professional_user_id);

-- 3. Tabela de alertas de saúde
CREATE TABLE public.health_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  alert_type text NOT NULL DEFAULT 'parameter',
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  severity text NOT NULL DEFAULT 'medium',
  is_read boolean NOT NULL DEFAULT false,
  is_dismissed boolean NOT NULL DEFAULT false,
  related_data jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.health_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own alerts"
ON public.health_alerts FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can update own alerts"
ON public.health_alerts FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Service can insert alerts"
ON public.health_alerts FOR INSERT TO service_role
WITH CHECK (true);

CREATE POLICY "Users can insert own alerts"
ON public.health_alerts FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own alerts"
ON public.health_alerts FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- 4. Função para verificar acesso do profissional
CREATE OR REPLACE FUNCTION public.professional_has_access(_prof_user_id uuid, _patient_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.professional_patient_access
    WHERE professional_user_id = _prof_user_id
      AND patient_id = _patient_id
      AND is_active = true
  )
$$;

-- 5. Atualizar políticas de SELECT para incluir profissionais autorizados
DROP POLICY IF EXISTS "Users can read own patients" ON public.patients;
CREATE POLICY "Users and professionals can read patients"
ON public.patients FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.professional_has_access(auth.uid(), id));

DROP POLICY IF EXISTS "Users can read own lab_exams" ON public.lab_exams;
CREATE POLICY "Users and professionals can read lab_exams"
ON public.lab_exams FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.professional_has_access(auth.uid(), patient_id));

DROP POLICY IF EXISTS "Users can read own lab_results" ON public.lab_results;
CREATE POLICY "Users and professionals can read lab_results"
ON public.lab_results FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM lab_exams
  WHERE lab_exams.id = lab_results.exam_id
    AND (lab_exams.user_id = auth.uid() OR public.professional_has_access(auth.uid(), lab_exams.patient_id))
));

DROP POLICY IF EXISTS "Users can read own imaging_exams" ON public.imaging_exams;
CREATE POLICY "Users and professionals can read imaging_exams"
ON public.imaging_exams FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.professional_has_access(auth.uid(), patient_id));

DROP POLICY IF EXISTS "Users can read own prescriptions" ON public.prescriptions;
CREATE POLICY "Users and professionals can read prescriptions"
ON public.prescriptions FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.professional_has_access(auth.uid(), patient_id));

DROP POLICY IF EXISTS "Users can read own prescription_items" ON public.prescription_items;
CREATE POLICY "Users and professionals can read prescription_items"
ON public.prescription_items FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM prescriptions
  WHERE prescriptions.id = prescription_items.prescription_id
    AND (prescriptions.user_id = auth.uid() OR public.professional_has_access(auth.uid(), prescriptions.patient_id))
));

DROP POLICY IF EXISTS "Users can read own appointments" ON public.appointments;
CREATE POLICY "Users and professionals can read appointments"
ON public.appointments FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.professional_has_access(auth.uid(), patient_id));

DROP POLICY IF EXISTS "Users can read own health_scores" ON public.health_scores;
CREATE POLICY "Users and professionals can read health_scores"
ON public.health_scores FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.professional_has_access(auth.uid(), patient_id));