ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS avatar_url text DEFAULT NULL;

-- Add analysis column to prescriptions for storing pharmaceutical analysis
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS ai_analysis jsonb DEFAULT NULL;