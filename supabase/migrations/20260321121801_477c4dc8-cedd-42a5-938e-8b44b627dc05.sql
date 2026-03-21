
CREATE TABLE public.health_scores (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  overall_score INTEGER NOT NULL DEFAULT 0,
  cardiovascular INTEGER,
  metabolic INTEGER,
  renal INTEGER,
  hepatic INTEGER,
  hematologic INTEGER,
  hormonal INTEGER,
  immunologic INTEGER,
  nutritional INTEGER,
  details JSONB DEFAULT '{}'::jsonb,
  calculated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.health_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own health_scores" ON public.health_scores FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own health_scores" ON public.health_scores FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own health_scores" ON public.health_scores FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX idx_health_scores_patient ON public.health_scores(patient_id, calculated_at DESC);
