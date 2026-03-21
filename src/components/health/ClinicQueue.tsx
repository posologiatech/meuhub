import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ClipboardList, Clock, UserCheck, Stethoscope, CheckCircle } from "lucide-react";
import { format, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function ClinicQueue() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchToday();
  }, [user]);

  const fetchToday = async () => {
    setLoading(true);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const { data } = await supabase
      .from("appointments")
      .select("*, patients(full_name, blood_type), health_professionals(full_name, specialty)")
      .eq("user_id", user!.id)
      .gte("date_time", today.toISOString())
      .lt("date_time", tomorrow.toISOString())
      .order("date_time");
    setAppointments(data || []);
    setLoading(false);
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("appointments").update({ status }).eq("id", id);
    fetchToday();
  };

  const statusConfig: Record<string, { label: string; icon: any; color: string }> = {
    scheduled: { label: "Aguardando", icon: Clock, color: "bg-blue-500/10 text-blue-600 border-blue-200" },
    confirmed: { label: "Confirmado", icon: UserCheck, color: "bg-amber-500/10 text-amber-600 border-amber-200" },
    in_progress: { label: "Em Atendimento", icon: Stethoscope, color: "bg-emerald-500/10 text-emerald-600 border-emerald-200" },
    completed: { label: "Finalizado", icon: CheckCircle, color: "bg-muted text-muted-foreground border-border" },
    cancelled: { label: "Cancelado", icon: Clock, color: "bg-destructive/10 text-destructive border-destructive/20" },
  };

  const waiting = appointments.filter(a => ["scheduled", "confirmed"].includes(a.status));
  const inProgress = appointments.filter(a => a.status === "in_progress");
  const completed = appointments.filter(a => ["completed", "cancelled"].includes(a.status));

  const QueueCard = ({ appt }: { appt: any }) => {
    const cfg = statusConfig[appt.status] || statusConfig.scheduled;
    const Icon = cfg.icon;
    return (
      <Card className={`border ${cfg.color}`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-sm">{appt.patients?.full_name || "Paciente"}</p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(appt.date_time), "HH:mm")} — {appt.health_professionals?.full_name || "Sem profissional"}
                </p>
                {appt.chief_complaint && <p className="text-xs mt-0.5">{appt.chief_complaint}</p>}
              </div>
            </div>
            <Badge variant="outline" className={cfg.color}>{cfg.label}</Badge>
          </div>
          <div className="flex gap-2 mt-3">
            {appt.status === "scheduled" && (
              <>
                <Button size="sm" variant="outline" onClick={() => updateStatus(appt.id, "confirmed")}>Confirmar Chegada</Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => updateStatus(appt.id, "cancelled")}>Cancelar</Button>
              </>
            )}
            {appt.status === "confirmed" && (
              <Button size="sm" onClick={() => updateStatus(appt.id, "in_progress")}>Iniciar Atendimento</Button>
            )}
            {appt.status === "in_progress" && (
              <Button size="sm" variant="outline" onClick={() => updateStatus(appt.id, "completed")}>Finalizar</Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-primary" /> Fila de Atendimento
        </h1>
        <p className="text-sm text-muted-foreground">
          {format(new Date(), "EEEE, dd 'de' MMMM", { locale: ptBR })} — {appointments.length} consultas hoje
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{waiting.length}</p>
            <p className="text-xs text-muted-foreground">Aguardando</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">{inProgress.length}</p>
            <p className="text-xs text-muted-foreground">Em atendimento</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-muted-foreground">{completed.length}</p>
            <p className="text-xs text-muted-foreground">Finalizados</p>
          </CardContent>
        </Card>
      </div>

      {/* Queue sections */}
      {waiting.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground mb-3">AGUARDANDO</h2>
          <div className="space-y-2">{waiting.map(a => <QueueCard key={a.id} appt={a} />)}</div>
        </div>
      )}
      {inProgress.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground mb-3">EM ATENDIMENTO</h2>
          <div className="space-y-2">{inProgress.map(a => <QueueCard key={a.id} appt={a} />)}</div>
        </div>
      )}
      {completed.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground mb-3">FINALIZADOS</h2>
          <div className="space-y-2">{completed.map(a => <QueueCard key={a.id} appt={a} />)}</div>
        </div>
      )}
      {appointments.length === 0 && !loading && (
        <Card><CardContent className="py-12 text-center text-muted-foreground">Nenhuma consulta agendada para hoje.</CardContent></Card>
      )}
    </div>
  );
}
