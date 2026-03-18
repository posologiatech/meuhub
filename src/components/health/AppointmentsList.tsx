import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Loader2, CalendarDays, MapPin, Stethoscope } from "lucide-react";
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
}

interface Professional { id: string; full_name: string; specialty: string; }
interface Patient { id: string; full_name: string; }

const emptyAppointment = {
  id: "", patient_id: "", professional_id: "", date_time: "",
  clinic_name: "", clinic_address: "", clinic_phone: "",
  chief_complaint: "", notes: "", status: "scheduled",
};

export default function AppointmentsList() {
  const { user } = useAuth();
  const [list, setList] = useState<Appointment[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(emptyAppointment);
  const [saving, setSaving] = useState(false);

  const fetchAll = async () => {
    if (!user) return;
    const [appts, profs, pats] = await Promise.all([
      supabase.from("appointments").select("*, health_professionals(full_name, specialty)").eq("user_id", user.id).order("date_time", { ascending: false }),
      supabase.from("health_professionals").select("id, full_name, specialty").eq("user_id", user.id).order("full_name"),
      supabase.from("patients").select("id, full_name").eq("user_id", user.id),
    ]);
    setList((appts.data as any[]) ?? []);
    setProfessionals((profs.data as Professional[]) ?? []);
    setPatients((pats.data as Patient[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, [user]);

  const openNew = () => {
    const defaultPatient = patients.length > 0 ? patients[0].id : "";
    setEditing({ ...emptyAppointment, patient_id: defaultPatient, date_time: new Date().toISOString().slice(0, 16) });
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
    if (editing.id) {
      ({ error } = await supabase.from("appointments").update(payload).eq("id", editing.id));
    } else {
      ({ error } = await supabase.from("appointments").insert(payload));
    }
    setSaving(false);

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: editing.id ? "Consulta atualizada!" : "Consulta agendada!" });
      setDialogOpen(false);
      fetchAll();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("appointments").delete().eq("id", id);
    if (error) toast({ title: "Erro", description: error.message, variant: "destructive" });
    else { toast({ title: "Consulta removida" }); fetchAll(); }
  };

  const set = (field: string, value: string) => setEditing((e) => ({ ...e, [field]: value }));

  const statusColors: Record<string, string> = {
    scheduled: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    completed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Consultas</h1>
          <p className="text-muted-foreground text-sm">Agenda de consultas médicas</p>
        </div>
        <Button onClick={openNew} disabled={patients.length === 0}>
          <Plus className="h-4 w-4 mr-2" /> Nova Consulta
        </Button>
      </div>

      {patients.length === 0 && (
        <Card><CardContent className="py-8 text-center text-muted-foreground">
          <p>Cadastre um paciente primeiro em "Paciente" para agendar consultas.</p>
        </CardContent></Card>
      )}

      {list.length === 0 && patients.length > 0 ? (
        <Card><CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <CalendarDays className="h-10 w-10 mb-3 opacity-40" />
          <p className="font-medium">Nenhuma consulta agendada</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {list.map((a) => (
            <Card key={a.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-foreground">
                      {format(new Date(a.date_time), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                    </span>
                    <span className={`text-[10px] uppercase px-2 py-0.5 rounded font-bold ${statusColors[a.status] || ""}`}>
                      {a.status === "scheduled" ? "Agendada" : a.status === "completed" ? "Realizada" : "Cancelada"}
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
                <div className="flex gap-1 ml-3 shrink-0">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(a.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing.id ? "Editar Consulta" : "Nova Consulta"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>Paciente *</Label>
              <Select value={editing.patient_id} onValueChange={(v) => set("patient_id", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Profissional</Label>
              <Select value={editing.professional_id} onValueChange={(v) => set("professional_id", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione (opcional)" /></SelectTrigger>
                <SelectContent>{professionals.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name} — {p.specialty}</SelectItem>)}</SelectContent>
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
