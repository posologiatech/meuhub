import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { CalendarDays, Plus, Clock, User, ChevronLeft, ChevronRight } from "lucide-react";
import { format, addDays, startOfWeek, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Appointment {
  id: string;
  date_time: string;
  status: string;
  chief_complaint: string | null;
  notes: string | null;
  patient_id: string;
  professional_id: string | null;
  patients?: { full_name: string } | null;
  health_professionals?: { full_name: string; specialty: string | null } | null;
}

export default function ClinicAgenda() {
  const { user } = useAuth();
  const { patients } = usePatient();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [selectedProfessional, setSelectedProfessional] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newAppt, setNewAppt] = useState({ date_time: "", patient_id: "", professional_id: "", chief_complaint: "", clinic_name: "", clinic_address: "", clinic_phone: "" });

  const handleProfessionalChange = (professionalId: string) => {
    const prof = professionals.find((p: any) => p.id === professionalId);
    setNewAppt(prev => ({
      ...prev,
      professional_id: professionalId,
      clinic_name: prof?.clinic_name || "",
      clinic_address: prof?.clinic_address || "",
      clinic_phone: prof?.phone || "",
    }));
  };

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  useEffect(() => {
    if (user) { fetchAppointments(); fetchProfessionals(); }
  }, [user, weekStart]);

  const fetchProfessionals = async () => {
    const { data } = await supabase.from("health_professionals").select("*").eq("user_id", user!.id);
    setProfessionals(data || []);
  };

  const fetchAppointments = async () => {
    setLoading(true);
    const from = weekStart.toISOString();
    const to = addDays(weekStart, 7).toISOString();
    const { data } = await supabase
      .from("appointments")
      .select("*, patients(full_name), health_professionals(full_name, specialty)")
      .eq("user_id", user!.id)
      .gte("date_time", from)
      .lt("date_time", to)
      .order("date_time");
    setAppointments((data as any[]) || []);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!newAppt.date_time || !newAppt.patient_id) {
      toast({ title: "Preencha data e paciente", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("appointments").insert({
      date_time: newAppt.date_time,
      patient_id: newAppt.patient_id,
      professional_id: newAppt.professional_id || null,
      chief_complaint: newAppt.chief_complaint,
      clinic_name: newAppt.clinic_name || null,
      clinic_address: newAppt.clinic_address || null,
      clinic_phone: newAppt.clinic_phone || null,
      user_id: user!.id,
    });
    if (error) {
      toast({ title: "Erro ao criar consulta", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Consulta agendada!" });
      setDialogOpen(false);
      setNewAppt({ date_time: "", patient_id: "", professional_id: "", chief_complaint: "", clinic_name: "", clinic_address: "", clinic_phone: "" });
      fetchAppointments();
    }
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("appointments").update({ status }).eq("id", id);
    fetchAppointments();
  };

  const statusColor: Record<string, string> = {
    scheduled: "bg-blue-500/10 text-blue-600",
    confirmed: "bg-emerald-500/10 text-emerald-600",
    completed: "bg-muted text-muted-foreground",
    cancelled: "bg-destructive/10 text-destructive",
    in_progress: "bg-amber-500/10 text-amber-600",
  };

  const statusLabel: Record<string, string> = {
    scheduled: "Agendada",
    confirmed: "Confirmada",
    completed: "Realizada",
    cancelled: "Cancelada",
    in_progress: "Em andamento",
  };

  const filtered = selectedProfessional === "all"
    ? appointments
    : appointments.filter(a => a.professional_id === selectedProfessional);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-primary" /> Agenda Integrada
          </h1>
          <p className="text-sm text-muted-foreground">Gerencie horários por profissional</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={selectedProfessional} onValueChange={setSelectedProfessional}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Todos os profissionais" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {professionals.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nova Consulta</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Agendar Consulta</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Data e Hora</Label>
                  <Input type="datetime-local" value={newAppt.date_time} onChange={e => setNewAppt(prev => ({ ...prev, date_time: e.target.value }))} />
                </div>
                <div>
                  <Label>Paciente</Label>
                  <Select value={newAppt.patient_id} onValueChange={v => setNewAppt(prev => ({ ...prev, patient_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {patients.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Profissional (opcional)</Label>
                  <Select value={newAppt.professional_id} onValueChange={handleProfessionalChange}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {professionals.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}{p.specialty ? ` — ${p.specialty}` : ""}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {newAppt.professional_id && (
                  <div className="space-y-3 rounded-md border border-border p-3 bg-muted/30">
                    <p className="text-xs font-medium text-muted-foreground">Dados do local</p>
                    <div>
                      <Label>Clínica / Hospital</Label>
                      <Input value={newAppt.clinic_name} onChange={e => setNewAppt(prev => ({ ...prev, clinic_name: e.target.value }))} placeholder="Nome do local" />
                    </div>
                    <div>
                      <Label>Endereço</Label>
                      <Input value={newAppt.clinic_address} onChange={e => setNewAppt(prev => ({ ...prev, clinic_address: e.target.value }))} placeholder="Endereço completo" />
                    </div>
                    <div>
                      <Label>Telefone</Label>
                      <Input value={newAppt.clinic_phone} onChange={e => setNewAppt(prev => ({ ...prev, clinic_phone: e.target.value }))} placeholder="Telefone" />
                    </div>
                  </div>
                )}
                <div>
                  <Label>Queixa principal</Label>
                  <Textarea value={newAppt.chief_complaint} onChange={e => setNewAppt(prev => ({ ...prev, chief_complaint: e.target.value }))} />
                </div>
                <Button onClick={handleCreate} className="w-full">Agendar</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Week navigation */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => setWeekStart(addDays(weekStart, -7))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-medium">
          {format(weekStart, "dd MMM", { locale: ptBR })} — {format(addDays(weekStart, 6), "dd MMM yyyy", { locale: ptBR })}
        </span>
        <Button variant="ghost" size="sm" onClick={() => setWeekStart(addDays(weekStart, 7))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Week grid */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
        {weekDays.map(day => {
          const dayAppts = filtered.filter(a => isSameDay(new Date(a.date_time), day));
          const isToday = isSameDay(day, new Date());
          return (
            <Card key={day.toISOString()} className={isToday ? "ring-2 ring-primary" : ""}>
              <CardHeader className="py-2 px-3">
                <p className={`text-xs font-semibold uppercase ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                  {format(day, "EEE", { locale: ptBR })}
                </p>
                <p className="text-lg font-bold">{format(day, "dd")}</p>
              </CardHeader>
              <CardContent className="px-2 pb-2 space-y-1">
                {dayAppts.length === 0 && <p className="text-[10px] text-muted-foreground text-center py-2">—</p>}
                {dayAppts.map(a => (
                  <div key={a.id} className={`rounded-md p-1.5 text-[11px] ${statusColor[a.status] || "bg-muted"}`}>
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span className="font-medium">{format(new Date(a.date_time), "HH:mm")}</span>
                    </div>
                    <p className="truncate font-medium">{(a as any).patients?.full_name || "Paciente"}</p>
                    {(a as any).health_professionals && (
                      <p className="truncate text-[10px] opacity-70">{(a as any).health_professionals.full_name}</p>
                    )}
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {a.status === "scheduled" && (
                        <>
                          <button onClick={() => updateStatus(a.id, "confirmed")} className="text-[9px] underline">Confirmar</button>
                          <button onClick={() => updateStatus(a.id, "cancelled")} className="text-[9px] underline text-destructive">Cancelar</button>
                        </>
                      )}
                      {a.status === "confirmed" && (
                        <button onClick={() => updateStatus(a.id, "in_progress")} className="text-[9px] underline">Iniciar</button>
                      )}
                      {a.status === "in_progress" && (
                        <button onClick={() => updateStatus(a.id, "completed")} className="text-[9px] underline">Finalizar</button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
