
CREATE TABLE public.vitals_analyses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  health_score INTEGER,
  summary TEXT,
  indicators JSONB DEFAULT '[]'::jsonb,
  insights JSONB DEFAULT '[]'::jsonb,
  recommendations JSONB DEFAULT '[]'::jsonb,
  provider TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.vitals_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own vitals_analyses"
  ON public.vitals_analyses FOR SELECT
  USING (auth.uid() = user_id OR professional_has_access(auth.uid(), patient_id));

CREATE POLICY "Users can insert own vitals_analyses"
  ON public.vitals_analyses FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own vitals_analyses"
  ON public.vitals_analyses FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert vitals_analyses"
  ON public.vitals_analyses FOR INSERT
  TO service_role
  WITH CHECK (true);

CREATE INDEX idx_vitals_analyses_patient ON public.vitals_analyses(patient_id, created_at DESC);
