
-- Table to track exams requested at an appointment
CREATE TABLE public.appointment_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  exam_name text NOT NULL,
  exam_type text NOT NULL DEFAULT 'lab', -- 'lab' or 'imaging'
  status text NOT NULL DEFAULT 'pending', -- 'pending' or 'completed'
  lab_exam_id uuid REFERENCES public.lab_exams(id) ON DELETE SET NULL,
  imaging_exam_id uuid REFERENCES public.imaging_exams(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.appointment_exams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own appointment_exams"
  ON public.appointment_exams FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own appointment_exams"
  ON public.appointment_exams FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own appointment_exams"
  ON public.appointment_exams FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own appointment_exams"
  ON public.appointment_exams FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
