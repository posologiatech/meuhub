import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ServiceClick {
  service_id: string;
  total_clicks: number;
}

export interface ServiceMetric {
  id: string;
  service_id: string;
  metric_date: string;
  total_users: number;
  active_users: number;
  subscribers: number;
  ai_requests: number;
  ai_tokens_used: number;
  ai_cost_usd: number;
  revenue_usd: number;
  mrr_usd: number;
}

export function useServiceClicks(days = 30) {
  return useQuery({
    queryKey: ["service_clicks", days],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - days);

      const { data, error } = await supabase
        .from("service_clicks")
        .select("service_id, clicked_at")
        .gte("clicked_at", since.toISOString());

      if (error) throw error;

      // Aggregate clicks per service
      const map: Record<string, number> = {};
      (data ?? []).forEach((row: any) => {
        map[row.service_id] = (map[row.service_id] || 0) + 1;
      });

      return Object.entries(map).map(([service_id, total_clicks]) => ({
        service_id,
        total_clicks,
      })) as ServiceClick[];
    },
  });
}

export function useServiceMetrics() {
  return useQuery({
    queryKey: ["service_metrics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("service_metrics")
        .select("*")
        .order("metric_date", { ascending: false });

      if (error) throw error;
      return (data ?? []) as ServiceMetric[];
    },
  });
}

export async function trackClick(serviceId: string) {
  await supabase.from("service_clicks").insert({
    service_id: serviceId,
    user_agent: navigator.userAgent,
    referrer: document.referrer || null,
  });
}
