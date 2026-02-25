
-- Remover políticas permissivas de service_metrics (edge function usa service_role_key)
DROP POLICY "Insert via service key" ON public.service_metrics;
DROP POLICY "Update via service key" ON public.service_metrics;
