import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Category {
  id: string;
  name: string;
  slug: string;
  display_order: number;
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  url: string;
  icon: string | null;
  category_id: string | null;
  display_order: number;
  is_active: boolean;
  metrics_endpoint: string | null;
  database_url: string | null;
  database_account: string | null;
  repository_url: string | null;
  repository_account: string | null;
  created_at: string;
  updated_at: string;
}

export interface SiteSetting {
  key: string;
  value: Record<string, string>;
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .order("display_order");
      if (error) throw error;
      return data as Category[];
    },
  });
}

export function useServices(includeInactive = false) {
  return useQuery({
    queryKey: ["services", includeInactive],
    queryFn: async () => {
      let query = supabase.from("services").select("*").order("display_order");
      if (!includeInactive) {
        query = query.eq("is_active", true);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data as Service[];
    },
  });
}

export function useSiteSettings() {
  return useQuery({
    queryKey: ["site_settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("*");
      if (error) throw error;
      const map: Record<string, Record<string, string>> = {};
      (data as SiteSetting[]).forEach((s) => {
        map[s.key] = s.value;
      });
      return map;
    },
  });
}
