CREATE TABLE public.ai_usage_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider text NOT NULL,
  model text,
  prompt_type text,
  tokens_input integer DEFAULT 0,
  tokens_output integer DEFAULT 0,
  estimated_cost_usd numeric(10,6) DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_usage_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read ai usage logs"
  ON public.ai_usage_log FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Service role can insert ai usage logs"
  ON public.ai_usage_log FOR INSERT
  TO service_role
  WITH CHECK (true);

CREATE INDEX idx_ai_usage_log_created_at ON public.ai_usage_log (created_at DESC);