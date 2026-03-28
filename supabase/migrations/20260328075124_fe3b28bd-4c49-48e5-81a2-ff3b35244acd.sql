
-- Add ON DELETE CASCADE to all foreign keys referencing patients(id)
-- First drop existing constraints, then re-add with CASCADE

-- access_logs
ALTER TABLE public.access_logs DROP CONSTRAINT IF EXISTS access_logs_patient_id_fkey;
ALTER TABLE public.access_logs ADD CONSTRAINT access_logs_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- appointments
ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_patient_id_fkey;
ALTER TABLE public.appointments ADD CONSTRAINT appointments_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- health_alerts
ALTER TABLE public.health_alerts DROP CONSTRAINT IF EXISTS health_alerts_patient_id_fkey;
ALTER TABLE public.health_alerts ADD CONSTRAINT health_alerts_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- health_scores
ALTER TABLE public.health_scores DROP CONSTRAINT IF EXISTS health_scores_patient_id_fkey;
ALTER TABLE public.health_scores ADD CONSTRAINT health_scores_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- imaging_exams
ALTER TABLE public.imaging_exams DROP CONSTRAINT IF EXISTS imaging_exams_patient_id_fkey;
ALTER TABLE public.imaging_exams ADD CONSTRAINT imaging_exams_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- lab_exams
ALTER TABLE public.lab_exams DROP CONSTRAINT IF EXISTS lab_exams_patient_id_fkey;
ALTER TABLE public.lab_exams ADD CONSTRAINT lab_exams_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- prescriptions
ALTER TABLE public.prescriptions DROP CONSTRAINT IF EXISTS prescriptions_patient_id_fkey;
ALTER TABLE public.prescriptions ADD CONSTRAINT prescriptions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- consent_records
ALTER TABLE public.consent_records DROP CONSTRAINT IF EXISTS consent_records_patient_id_fkey;
ALTER TABLE public.consent_records ADD CONSTRAINT consent_records_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- data_export_requests
ALTER TABLE public.data_export_requests DROP CONSTRAINT IF EXISTS data_export_requests_patient_id_fkey;
ALTER TABLE public.data_export_requests ADD CONSTRAINT data_export_requests_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- professional_patient_access
ALTER TABLE public.professional_patient_access DROP CONSTRAINT IF EXISTS professional_patient_access_patient_id_fkey;
ALTER TABLE public.professional_patient_access ADD CONSTRAINT professional_patient_access_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- professional_notes
ALTER TABLE public.professional_notes DROP CONSTRAINT IF EXISTS professional_notes_patient_id_fkey;
ALTER TABLE public.professional_notes ADD CONSTRAINT professional_notes_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- patient_tags
ALTER TABLE public.patient_tags DROP CONSTRAINT IF EXISTS patient_tags_patient_id_fkey;
ALTER TABLE public.patient_tags ADD CONSTRAINT patient_tags_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- patient_vaccines
ALTER TABLE public.patient_vaccines DROP CONSTRAINT IF EXISTS patient_vaccines_patient_id_fkey;
ALTER TABLE public.patient_vaccines ADD CONSTRAINT patient_vaccines_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- clinical_documents
ALTER TABLE public.clinical_documents DROP CONSTRAINT IF EXISTS clinical_documents_patient_id_fkey;
ALTER TABLE public.clinical_documents ADD CONSTRAINT clinical_documents_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- medical_records
ALTER TABLE public.medical_records DROP CONSTRAINT IF EXISTS medical_records_patient_id_fkey;
ALTER TABLE public.medical_records ADD CONSTRAINT medical_records_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- medical_calculators_log
ALTER TABLE public.medical_calculators_log DROP CONSTRAINT IF EXISTS medical_calculators_log_patient_id_fkey;
ALTER TABLE public.medical_calculators_log ADD CONSTRAINT medical_calculators_log_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- triage_results
ALTER TABLE public.triage_results DROP CONSTRAINT IF EXISTS triage_results_patient_id_fkey;
ALTER TABLE public.triage_results ADD CONSTRAINT triage_results_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- share_links (if exists)
ALTER TABLE public.share_links DROP CONSTRAINT IF EXISTS share_links_patient_id_fkey;
ALTER TABLE public.share_links ADD CONSTRAINT share_links_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;

-- beds
ALTER TABLE public.beds DROP CONSTRAINT IF EXISTS beds_patient_id_fkey;
ALTER TABLE public.beds ADD CONSTRAINT beds_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;

-- Create wearable vitals table for manual health data entry
CREATE TABLE public.wearable_vitals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  recorded_at timestamp with time zone NOT NULL DEFAULT now(),
  metric_type text NOT NULL, -- steps, heart_rate, sleep_hours, weight, blood_pressure, spo2, temperature, blood_glucose
  value numeric NOT NULL,
  value_secondary numeric, -- e.g. diastolic for blood_pressure
  unit text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'manual', -- manual, apple_health, google_fit
  notes text DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.wearable_vitals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own wearable_vitals"
  ON public.wearable_vitals FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Professionals can read wearable_vitals"
  ON public.wearable_vitals FOR SELECT
  TO authenticated
  USING (professional_has_access(auth.uid(), patient_id));

CREATE INDEX idx_wearable_vitals_patient ON public.wearable_vitals(patient_id, metric_type, recorded_at DESC);
