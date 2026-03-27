import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Stethoscope, CheckCircle2, AlertTriangle, XCircle, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import TriageChatDialog from "./TriageChatDialog";

interface TriageRecord {
  id: string;
  symptoms: string;
  urgency_level: string;
  ai_summary: string;
  recommendations: string;
  created_at: string;
  appointment_id: string | null;
}

const urgencyConfig: Record<string, { label: string; icon: typeof CheckCircle2; class: string; badge: string }> = {
  green: { label: "Não Urgente", icon: CheckCircle2, class: "border-primary/30", badge: "bg-green-500 text-white" },
  yellow: { label: "Urgente", icon: AlertTriangle, class: "border-yellow-500/30", badge: "bg-yellow-500 text-white" },
  red: { label: "Emergência", icon: XCircle, class: "border-destructive/30", badge: "bg-destructive text-destructive-foreground" },
};

export default function TriagePage() {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const [records, setRecords] = useState<TriageRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRecords = async () => {
    if (!user || !selectedPatientId) return;
    const { data } = await supabase
      .from("triage_results" as any)
      .select("*")
      .eq("user_id", user.id)
      .eq("patient_id", selectedPatientId)
      .order("created_at", { ascending: false }) as any;
    setRecords(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchRecords();
  }, [user, selectedPatientId]);

  const handleDelete = async (id: string) => {
    await supabase.from("triage_results" as any).delete().eq("id", id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Triagem de Sintomas</h1>
          <p className="text-muted-foreground text-sm">Avaliação inicial de urgência com assistente de IA</p>
        </div>
        <TriageChatDialog onComplete={fetchRecords} />
      </div>

      {records.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Stethoscope className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">Nenhuma triagem realizada</p>
            <p className="text-sm mt-1">Inicie uma triagem para avaliar seus sintomas</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {records.map((r) => {
            const config = urgencyConfig[r.urgency_level] || urgencyConfig.green;
            const Icon = config.icon;
            return (
              <Card key={r.id} className={cn("border", config.class)}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      <Badge className={cn("text-xs", config.badge)}>{config.label}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(r.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                      </span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(r.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                  <p className="text-sm font-medium text-foreground mb-1">{r.ai_summary}</p>
                  <p className="text-xs text-muted-foreground">{r.recommendations}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
