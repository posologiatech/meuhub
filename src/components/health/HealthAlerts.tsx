import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import {
  Bell, BellOff, AlertTriangle, TrendingUp, CalendarClock, Pill, Stethoscope,
  Loader2, RefreshCw, CheckCircle2, X, ChevronDown, ChevronUp
} from "lucide-react";
import { cn } from "@/lib/utils";

interface HealthAlert {
  id: string;
  alert_type: string;
  title: string;
  description: string;
  severity: string;
  is_read: boolean;
  is_dismissed: boolean;
  related_data: any;
  created_at: string;
}

const severityConfig: Record<string, { color: string; bg: string; border: string; label: string }> = {
  critical: { color: "text-red-600 dark:text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", label: "Crítico" },
  high: { color: "text-destructive", bg: "bg-destructive/10", border: "border-destructive/30", label: "Alto" },
  medium: { color: "text-yellow-600 dark:text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/30", label: "Médio" },
  low: { color: "text-primary", bg: "bg-primary/10", border: "border-primary/30", label: "Baixo" },
};

const typeIcons: Record<string, typeof AlertTriangle> = {
  parameter: AlertTriangle,
  trend: TrendingUp,
  exam_reminder: CalendarClock,
  prescription_expiry: Pill,
  appointment_reminder: Stethoscope,
};

const typeLabels: Record<string, string> = {
  parameter: "Parâmetro alterado",
  trend: "Tendência",
  exam_reminder: "Lembrete de exame",
  prescription_expiry: "Prescrição",
  appointment_reminder: "Consulta",
};

export default function HealthAlerts() {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const [alerts, setAlerts] = useState<HealthAlert[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const fetchAlerts = useCallback(async () => {
    if (!user || !selectedPatientId) return;
    const { data } = await supabase
      .from("health_alerts" as any)
      .select("*")
      .eq("user_id", user.id)
      .eq("patient_id", selectedPatientId)
      .eq("is_dismissed", false)
      .order("created_at", { ascending: false });
    setAlerts((data as any[] as HealthAlert[]) || []);
  }, [user, selectedPatientId]);

  const generateAlerts = useCallback(async () => {
    if (!selectedPatientId) return;
    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("health-alerts", {
        body: { patient_id: selectedPatientId },
      });
      if (error) throw error;
      await fetchAlerts();
      toast({ title: "Alertas atualizados" });
    } catch (e: any) {
      toast({ title: "Erro ao gerar alertas", description: e?.message, variant: "destructive" });
    }
    setLoading(false);
  }, [selectedPatientId, fetchAlerts]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const dismissAlert = async (id: string) => {
    await supabase.from("health_alerts" as any).update({ is_dismissed: true } as any).eq("id", id);
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const markRead = async (id: string) => {
    await supabase.from("health_alerts" as any).update({ is_read: true } as any).eq("id", id);
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, is_read: true } : a));
  };

  const unreadCount = alerts.filter(a => !a.is_read).length;
  const sortedAlerts = [...alerts].sort((a, b) => {
    const sev = ["critical", "high", "medium", "low"];
    return sev.indexOf(a.severity) - sev.indexOf(b.severity);
  });

  if (alerts.length === 0 && !loading) {
    return (
      <Card className="mb-6">
        <CardContent className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BellOff className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Nenhum alerta ativo</span>
          </div>
          <Button variant="outline" size="sm" onClick={generateAlerts} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1.5" />}
            Verificar
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-6">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2 cursor-pointer" onClick={() => setExpanded(!expanded)}>
            <Bell className="h-4 w-4 text-yellow-500" />
            Alertas Inteligentes
            {unreadCount > 0 && (
              <Badge variant="destructive" className="text-[9px] px-1.5 h-4">{unreadCount}</Badge>
            )}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </CardTitle>
          <Button variant="outline" size="sm" onClick={generateAlerts} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1.5" />}
            Atualizar
          </Button>
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="space-y-2">
          {sortedAlerts.map(alert => {
            const config = severityConfig[alert.severity] || severityConfig.medium;
            const Icon = typeIcons[alert.alert_type] || AlertTriangle;
            return (
              <div
                key={alert.id}
                className={cn(
                  "p-3 rounded-lg border transition-all cursor-pointer",
                  config.bg, config.border,
                  !alert.is_read && "ring-1 ring-offset-1",
                  alert.is_read && "opacity-70"
                )}
                onClick={() => !alert.is_read && markRead(alert.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <Icon className={cn("h-4 w-4 mt-0.5 shrink-0", config.color)} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{alert.title}</span>
                        <Badge variant="outline" className="text-[9px] px-1.5">{typeLabels[alert.alert_type]}</Badge>
                        <Badge variant="outline" className={cn("text-[9px] px-1.5", config.color)}>{config.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{alert.description}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 shrink-0" onClick={(e) => { e.stopPropagation(); dismissAlert(alert.id); }}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      )}
    </Card>
  );
}
