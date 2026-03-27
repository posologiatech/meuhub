
CREATE TABLE public.triage_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  symptoms text NOT NULL DEFAULT '',
  conversation jsonb NOT NULL DEFAULT '[]'::jsonb,
  urgency_level text NOT NULL DEFAULT 'green',
  ai_summary text NOT NULL DEFAULT '',
  recommendations text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.triage_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own triage_results" ON public.triage_results
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own triage_results" ON public.triage_results
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own triage_results" ON public.triage_results
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Professionals can read triage_results" ON public.triage_results
  FOR SELECT TO authenticated USING (professional_has_access(auth.uid(), patient_id));
