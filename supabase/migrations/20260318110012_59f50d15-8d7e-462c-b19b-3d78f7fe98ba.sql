
CREATE TABLE public.exam_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  exam_type text NOT NULL DEFAULT 'lab', -- 'lab' or 'imaging'
  lab_exam_id uuid REFERENCES public.lab_exams(id) ON DELETE CASCADE,
  imaging_exam_id uuid REFERENCES public.imaging_exams(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.exam_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own exam_files"
  ON public.exam_files FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own exam_files"
  ON public.exam_files FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own exam_files"
  ON public.exam_files FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
