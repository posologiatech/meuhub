import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Rocket, X } from "lucide-react";
import { useState } from "react";

interface SystemUpdate {
  id: string;
  title: string;
  description: string;
  status: string;
}

export function PipelineBanner({ onNavigate }: { onNavigate: () => void }) {
  const [dismissed, setDismissed] = useState(false);

  const { data: nextUpdate } = useQuery({
    queryKey: ["system_updates", "next_planned"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_updates")
        .select("*")
        .eq("status", "planned")
        .order("created_at", { ascending: true })
        .limit(1);
      if (error) throw error;
      return (data?.[0] as SystemUpdate) || null;
    },
  });

  if (dismissed || !nextUpdate) return null;

  return (
    <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-3 flex items-center gap-3">
      <Rocket className="h-5 w-5 text-primary shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">
          Próxima atualização: <span className="text-primary">{nextUpdate.title}</span>
        </p>
        {nextUpdate.description && (
          <p className="text-xs text-muted-foreground truncate">{nextUpdate.description}</p>
        )}
      </div>
      <button
        onClick={onNavigate}
        className="text-xs font-medium text-primary hover:underline shrink-0"
      >
        Ver pipeline
      </button>
      <button
        onClick={() => setDismissed(true)}
        className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground transition-colors shrink-0"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
