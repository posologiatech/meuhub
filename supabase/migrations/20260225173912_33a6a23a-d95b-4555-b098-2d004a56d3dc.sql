
-- Tabela para rastrear cliques nos serviços do hub
CREATE TABLE public.service_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  clicked_at timestamp with time zone NOT NULL DEFAULT now(),
  user_agent text,
  referrer text
);

ALTER TABLE public.service_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert clicks" ON public.service_clicks
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Admins can read clicks" ON public.service_clicks
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_service_clicks_service_id ON public.service_clicks(service_id);
CREATE INDEX idx_service_clicks_clicked_at ON public.service_clicks(clicked_at);

-- Tabela para métricas reportadas por cada serviço via API
CREATE TABLE public.service_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  metric_date date NOT NULL DEFAULT CURRENT_DATE,
  total_users integer DEFAULT 0,
  active_users integer DEFAULT 0,
  subscribers integer DEFAULT 0,
  ai_requests integer DEFAULT 0,
  ai_tokens_used bigint DEFAULT 0,
  ai_cost_usd numeric(10,2) DEFAULT 0,
  revenue_usd numeric(12,2) DEFAULT 0,
  mrr_usd numeric(12,2) DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(service_id, metric_date)
);

ALTER TABLE public.service_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read metrics" ON public.service_metrics
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Insert via service key" ON public.service_metrics
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Update via service key" ON public.service_metrics
  FOR UPDATE USING (true);

CREATE INDEX idx_service_metrics_service_date ON public.service_metrics(service_id, metric_date);

-- Trigger para updated_at
CREATE TRIGGER update_service_metrics_updated_at
  BEFORE UPDATE ON public.service_metrics
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
