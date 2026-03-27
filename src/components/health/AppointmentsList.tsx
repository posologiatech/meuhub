import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import GroupedAccordion from "./GroupedAccordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Loader2, CalendarDays, MapPin, Stethoscope, X, Filter, Calendar, HeartHandshake } from "lucide-react";
import TriageChatDialog from "./TriageChatDialog";
import { useUserRole } from "@/hooks/useUserRole";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Appointment {
  id: string;
  patient_id: string;
  professional_id: string | null;
  date_time: string;
  clinic_name: string;
  clinic_address: string;
  clinic_phone: string;
  chief_complaint: string;
  notes: string;
  status: string;
  health_professionals?: { full_name: string; specialty: string } | null;
  google_event_id?: string | null;
}

interface Professional { id: string; full_name: string; specialty: string; }

const emptyAppointment = {
  id: "", patient_id: "", professional_id: "", date_time: "",
  clinic_name: "", clinic_address: "", clinic_phone: "",
  chief_complaint: "", notes: "", status: "scheduled",
};

export default function AppointmentsList() {
  const { user, session } = useAuth();
  const { selectedPatientId } = usePatient();
  const { permissions } = useUserRole();
  const [list, setList] = useState<Appointment[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(emptyAppointment);
  const [saving, setSaving] = useState(false);

  // Filters
  const [filterYear, setFilterYear] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterProfessional, setFilterProfessional] = useState<string>("all");
  const [filterSpecialty, setFilterSpecialty] = useState<string>("all");
  const [filterSearch, setFilterSearch] = useState("");

  const fetchAll = async () => {
    if (!user || !selectedPatientId) return;
    const [appts, profs] = await Promise.all([
      supabase.from("appointments").select("*, health_professionals(full_name, specialty)").eq("user_id", user.id).eq("patient_id", selectedPatientId).order("date_time", { ascending: false }),
      supabase.from("health_professionals").select("id, full_name, specialty").eq("user_id", user.id).order("full_name"),
    ]);
    setList((appts.data as any[]) ?? []);
    setProfessionals((profs.data as Professional[]) ?? []);
    setLoading(false);
  };

  const syncGoogleCalendar = async (action: "create" | "update" | "delete", appointment: any, googleEventId?: string | null) => {
    const providerToken = session?.provider_token;
    if (!providerToken) {
      toast({ title: "⚠️ Google Calendar", description: "Token do Google não disponível. Faça logout e login novamente com Google para sincronizar.", variant: "destructive" });
      return null;
    }
    try {
      const { data, error } = await supabase.functions.invoke("sync-google-calendar", {
        body: { action, provider_token: providerToken, appointment, google_event_id: googleEventId },
      });
      if (error) throw error;
      if (data?.error === "no_provider_token" || data?.error === "google_api_error") {
        toast({ title: "⚠️ Google Calendar", description: data.message, variant: "destructive" });
        return null;
      }
      if (data?.success && action !== "delete") {
        toast({ title: "📅 Google Calendar", description: action === "create" ? "Evento criado no Google Calendar!" : "Evento atualizado no Google Calendar!" });
      }
      return data;
    } catch (err: any) {
      console.error("Google Calendar sync error:", err);
      toast({ title: "⚠️ Google Calendar", description: "Não foi possível sincronizar. A consulta foi salva normalmente." });
      return null;
    }
  };

  useEffect(() => { fetchAll(); }, [user, selectedPatientId]);

  const openNew = () => {
    setEditing({ ...emptyAppointment, patient_id: selectedPatientId, date_time: new Date().toISOString().slice(0, 16) });
    setDialogOpen(true);
  };

  const openEdit = (a: Appointment) => {
    setEditing({
      id: a.id, patient_id: a.patient_id, professional_id: a.professional_id || "",
      date_time: a.date_time ? new Date(a.date_time).toISOString().slice(0, 16) : "",
      clinic_name: a.clinic_name, clinic_address: a.clinic_address, clinic_phone: a.clinic_phone,
      chief_complaint: a.chief_complaint, notes: a.notes, status: a.status,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!user) return;
    if (!editing.patient_id) { toast({ title: "Selecione um paciente", variant: "destructive" }); return; }
    if (!editing.date_time) { toast({ title: "Data/hora é obrigatória", variant: "destructive" }); return; }
    setSaving(true);

    const payload = {
      user_id: user.id,
      patient_id: editing.patient_id,
      professional_id: editing.professional_id || null,
      date_time: new Date(editing.date_time).toISOString(),
      clinic_name: editing.clinic_name,
      clinic_address: editing.clinic_address,
      clinic_phone: editing.clinic_phone,
      chief_complaint: editing.chief_complaint,
      notes: editing.notes,
      status: editing.status,
    };

    let error;
    let appointmentId = editing.id;
    let existingGoogleEventId: string | null = null;

    if (editing.id) {
      // Get existing google_event_id for update
      const existing = list.find(a => a.id === editing.id);
      existingGoogleEventId = existing?.google_event_id || null;
      ({ error } = await supabase.from("appointments").update(payload).eq("id", editing.id));
    } else {
      const { data, error: insertError } = await supabase.from("appointments").insert(payload).select("id").single();
      error = insertError;
      if (data) appointmentId = data.id;
    }

    if (error) {
      setSaving(false);
      toast({ title: "Erro", description: error.message, variant: "destructive" });
      return;
    }

    // Find professional name for calendar event
    const prof = professionals.find(p => p.id === editing.professional_id);
    const calendarAppointment = {
      date_time: new Date(editing.date_time).toISOString(),
      professional_name: prof?.full_name || "",
      specialty: prof?.specialty || "",
      clinic_name: editing.clinic_name,
      clinic_address: editing.clinic_address,
      clinic_phone: editing.clinic_phone,
      chief_complaint: editing.chief_complaint,
      notes: editing.notes,
    };

    const action = editing.id ? "update" : "create";
    const calResult = await syncGoogleCalendar(action, calendarAppointment, existingGoogleEventId);

    // Save google_event_id if we got one
    if (calResult?.event_id && appointmentId) {
      await supabase.from("appointments").update({ google_event_id: calResult.event_id } as any).eq("id", appointmentId);
    }

    setSaving(false);
    toast({ title: editing.id ? "Consulta atualizada!" : "Consulta agendada!" });
    setDialogOpen(false);
    fetchAll();
  };

  const handleDelete = async (id: string) => {
    const appointment = list.find(a => a.id === id);
    const { error } = await supabase.from("appointments").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      // Try to remove from Google Calendar
      if (appointment?.google_event_id) {
        await syncGoogleCalendar("delete", {}, appointment.google_event_id);
      }
      toast({ title: "Consulta removida" });
      fetchAll();
    }
  };

  const set = (field: string, value: string) => setEditing((e) => ({ ...e, [field]: value }));

  const statusColors: Record<string, string> = {
    scheduled: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    completed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  };


  // Derived filter options
  const availableYears = [...new Set(list.map(a => new Date(a.date_time).getFullYear()))].sort((a, b) => b - a);
  const availableSpecialties = [...new Set(
    list.map(a => a.health_professionals?.specialty).filter(Boolean)
  )].sort() as string[];
  const availableProfessionals = [...new Set(
    list.map(a => a.health_professionals?.full_name).filter(Boolean)
  )].sort() as string[];

  const filteredList = list.filter(a => {
    if (filterYear !== "all" && new Date(a.date_time).getFullYear().toString() !== filterYear) return false;
    if (filterStatus !== "all" && a.status !== filterStatus) return false;
    if (filterProfessional !== "all" && a.health_professionals?.full_name !== filterProfessional) return false;
    if (filterSpecialty !== "all" && a.health_professionals?.specialty !== filterSpecialty) return false;
    if (filterSearch.trim()) {
      const s = filterSearch.toLowerCase();
      const matchName = a.health_professionals?.full_name?.toLowerCase().includes(s);
      const matchClinic = a.clinic_name?.toLowerCase().includes(s);
      const matchComplaint = a.chief_complaint?.toLowerCase().includes(s);
      if (!matchName && !matchClinic && !matchComplaint) return false;
    }
    return true;
  });

  const hasActiveFilters = filterYear !== "all" || filterStatus !== "all" || filterProfessional !== "all" || filterSpecialty !== "all" || filterSearch.trim() !== "";

  const clearFilters = () => {
    setFilterYear("all");
    setFilterStatus("all");
    setFilterProfessional("all");
    setFilterSpecialty("all");
    setFilterSearch("");
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Consultas</h1>
          <p className="text-muted-foreground text-sm">Agenda de consultas médicas</p>
        </div>
        <div className="flex items-center gap-2">
          <TriageChatDialog onComplete={fetchAll} />
          {permissions.canScheduleAppointments && (
            <Button onClick={openNew} disabled={!selectedPatientId}>
              <Plus className="h-4 w-4 mr-2" /> Nova Consulta
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      {list.length > 0 && (
        <Card className="mb-4">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">Filtros</span>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" className="h-6 text-xs ml-auto" onClick={clearFilters}>
                  <X className="h-3 w-3 mr-1" /> Limpar
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              <Select value={filterYear} onValueChange={setFilterYear}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Ano" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os anos</SelectItem>
                  {availableYears.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  <SelectItem value="scheduled">Agendada</SelectItem>
                  <SelectItem value="completed">Realizada</SelectItem>
                  <SelectItem value="cancelled">Cancelada</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterSpecialty} onValueChange={setFilterSpecialty}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Especialidade" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas especialidades</SelectItem>
                  {availableSpecialties.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterProfessional} onValueChange={setFilterProfessional}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Profissional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos profissionais</SelectItem>
                  {availableProfessionals.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input
                placeholder="Buscar..."
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            {hasActiveFilters && (
              <p className="text-xs text-muted-foreground mt-2">
                {filteredList.length} de {list.length} consulta{list.length !== 1 ? "s" : ""}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedPatientId && (
        <Card><CardContent className="py-8 text-center text-muted-foreground">
          <p>Cadastre um paciente primeiro em "Paciente" para agendar consultas.</p>
        </CardContent></Card>
      )}

      {list.length === 0 && selectedPatientId ? (
        <Card><CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <CalendarDays className="h-10 w-10 mb-3 opacity-40" />
          <p className="font-medium">Nenhuma consulta agendada</p>
        </CardContent></Card>
      ) : filteredList.length === 0 && hasActiveFilters ? (
        <Card><CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Filter className="h-10 w-10 mb-3 opacity-40" />
          <p className="font-medium">Nenhuma consulta encontrada com os filtros atuais</p>
          <Button variant="link" size="sm" onClick={clearFilters} className="mt-2">Limpar filtros</Button>
        </CardContent></Card>
      ) : (
        <GroupedAccordion
          items={filteredList}
          groupBy={(a) => a.status}
          groupOrder={["scheduled", "completed", "cancelled"]}
          groupLabel={(key, items) => {
            const labels: Record<string, string> = { scheduled: "Agendadas", completed: "Realizadas", cancelled: "Canceladas" };
            return `${labels[key] || key} (${items.length})`;
          }}
          renderItem={(a) => {
            return (
              <div className="flex items-start justify-between p-4 hover:bg-muted/30 transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-foreground">
                      {format(new Date(a.date_time), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {a.health_professionals && (
                      <span className="flex items-center gap-1"><Stethoscope className="h-3 w-3" /> {a.health_professionals.full_name}{a.health_professionals.specialty ? ` — ${a.health_professionals.specialty}` : ""}</span>
                    )}
                    {a.clinic_name && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {a.clinic_name}</span>}
                    {a.chief_complaint && <span className="italic">"{a.chief_complaint}"</span>}
                  </div>

                  {a.clinic_address && a.clinic_address.trim().length > 5 && (
                    <div className="mt-2 rounded-lg overflow-hidden border border-border max-w-md">
                      <iframe
                        title="Mapa"
                        width="100%"
                        height="120"
                        style={{ border: 0 }}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        src={`https://maps.google.com/maps?q=${encodeURIComponent(a.clinic_address)}&output=embed&z=15`}
                      />
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.clinic_address)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-3 py-1.5 text-xs text-primary hover:underline bg-muted/50"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MapPin className="h-3 w-3" /> {a.clinic_address} — Abrir no Google Maps
                      </a>
                    </div>
                  )}
                </div>
                {!permissions.readOnly && (
                  <div className="flex gap-1 ml-3 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(a.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                )}
              </div>
            );
          }}
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing.id ? "Editar Consulta" : "Nova Consulta"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>Profissional</Label>
              <Select value={editing.professional_id} onValueChange={(v) => set("professional_id", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione (opcional)" /></SelectTrigger>
                <SelectContent>{[...professionals].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")).map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name} — {p.specialty}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Data e Hora *</Label>
                <Input type="datetime-local" value={editing.date_time} onChange={(e) => set("date_time", e.target.value)} />
              </div>
              <div>
                <Label>Status</Label>
                <Select value={editing.status} onValueChange={(v) => set("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="scheduled">Agendada</SelectItem>
                    <SelectItem value="completed">Realizada</SelectItem>
                    <SelectItem value="cancelled">Cancelada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Queixa Principal</Label>
              <Textarea value={editing.chief_complaint} onChange={(e) => set("chief_complaint", e.target.value)} rows={2} placeholder="Motivo da consulta..." />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Clínica / Hospital</Label>
                <Input value={editing.clinic_name} onChange={(e) => set("clinic_name", e.target.value)} />
              </div>
              <div>
                <Label>Telefone</Label>
                <Input value={editing.clinic_phone} onChange={(e) => set("clinic_phone", e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Endereço</Label>
              <Input value={editing.clinic_address} onChange={(e) => set("clinic_address", e.target.value)} placeholder="Rua, número, bairro, cidade..." />
              {editing.clinic_address.trim().length > 5 && (
                <div className="mt-2 rounded-lg overflow-hidden border border-border">
                  <iframe
                    title="Mapa do endereço"
                    width="100%"
                    height="180"
                    style={{ border: 0 }}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://maps.google.com/maps?q=${encodeURIComponent(editing.clinic_address)}&output=embed&z=15`}
                  />
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(editing.clinic_address)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3 py-2 text-xs text-primary hover:underline bg-muted/50"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MapPin className="h-3 w-3" /> Abrir no Google Maps
                  </a>
                </div>
              )}
            </div>
            <div>
              <Label>Observações</Label>
              <Textarea value={editing.notes} onChange={(e) => set("notes", e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
