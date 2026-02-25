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

export function useServices() {
  return useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("is_active", true)
        .order("display_order");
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
