import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { FileText, Plus, Clock, Stethoscope, Printer, Lock, Weight, Ruler, Heart } from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface MedRecord {
  id: string;
  record_type: string;
  content: any;
  signed_at: string | null;
  created_at: string;
  professional_id: string | null;
  health_professionals?: { full_name: string; specialty: string | null } | null;
}

export default function MedicalRecord() {
  const { user } = useAuth();
  const { selectedPatientId, selectedPatient } = usePatient();
  const [records, setRecords] = useState<MedRecord[]>([]);
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newRecord, setNewRecord] = useState({
    record_type: "consultation",
    professional_id: "",
    weight: "",
    height: "",
    blood_pressure: "",
    heart_rate: "",
    notes: "",
    diagnosis: "",
    plan: "",
  });

  useEffect(() => {
    if (user && selectedPatientId) {
      fetchRecords();
      fetchProfessionals();
    }
  }, [user, selectedPatientId]);

  const fetchRecords = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("medical_records")
      .select("*, health_professionals(full_name, specialty)")
      .eq("user_id", user!.id)
      .eq("patient_id", selectedPatientId)
      .order("created_at", { ascending: false });
    setRecords((data as any[]) || []);
    setLoading(false);
  };

  const fetchProfessionals = async () => {
    const { data } = await supabase.from("health_professionals").select("*").eq("user_id", user!.id);
    setProfessionals(data || []);
  };

  const handleCreate = async () => {
    if (!selectedPatientId) return;
    const content = {
      weight: newRecord.weight,
      height: newRecord.height,
      blood_pressure: newRecord.blood_pressure,
      heart_rate: newRecord.heart_rate,
      bmi: newRecord.weight && newRecord.height
        ? (parseFloat(newRecord.weight) / Math.pow(parseFloat(newRecord.height) / 100, 2)).toFixed(1)
        : "",
      notes: newRecord.notes,
      diagnosis: newRecord.diagnosis,
      plan: newRecord.plan,
    };

    const { error } = await supabase.from("medical_records").insert({
      patient_id: selectedPatientId,
      user_id: user!.id,
      professional_id: newRecord.professional_id || null,
      record_type: newRecord.record_type,
      content,
    });

    if (error) {
      toast({ title: "Erro ao salvar prontuário", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Prontuário salvo!" });
      setDialogOpen(false);
      setNewRecord({ record_type: "consultation", professional_id: "", weight: "", height: "", blood_pressure: "", heart_rate: "", notes: "", diagnosis: "", plan: "" });
      fetchRecords();
    }
  };

  const recordTypeLabel: { [key: string]: string } = {
    consultation: "Consulta",
    return_visit: "Retorno",
    first_visit: "Primeira Consulta",
    emergency: "Emergência",
    procedure: "Procedimento",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" /> Prontuário Eletrônico
          </h1>
          <p className="text-sm text-muted-foreground">
            {selectedPatient?.full_name || "Selecione um paciente"}
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Registro</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Novo Registro de Prontuário</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Tipo</Label>
                  <Select value={newRecord.record_type} onValueChange={v => setNewRecord(p => ({ ...p, record_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="first_visit">Primeira Consulta</SelectItem>
                      <SelectItem value="consultation">Consulta</SelectItem>
                      <SelectItem value="return_visit">Retorno</SelectItem>
                      <SelectItem value="emergency">Emergência</SelectItem>
                      <SelectItem value="procedure">Procedimento</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Profissional</Label>
                  <Select value={newRecord.professional_id} onValueChange={v => setNewRecord(p => ({ ...p, professional_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {professionals.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sinais Vitais</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs">Peso (kg)</Label>
                  <Input type="number" placeholder="70" value={newRecord.weight} onChange={e => setNewRecord(p => ({ ...p, weight: e.target.value }))} />
                </div>
                <div>
                  <Label className="text-xs">Altura (cm)</Label>
                  <Input type="number" placeholder="170" value={newRecord.height} onChange={e => setNewRecord(p => ({ ...p, height: e.target.value }))} />
                </div>
                <div>
                  <Label className="text-xs">PA (mmHg)</Label>
                  <Input placeholder="120/80" value={newRecord.blood_pressure} onChange={e => setNewRecord(p => ({ ...p, blood_pressure: e.target.value }))} />
                </div>
                <div>
                  <Label className="text-xs">FC (bpm)</Label>
                  <Input type="number" placeholder="72" value={newRecord.heart_rate} onChange={e => setNewRecord(p => ({ ...p, heart_rate: e.target.value }))} />
                </div>
              </div>
              {newRecord.weight && newRecord.height && (
                <p className="text-xs text-muted-foreground">
                  IMC calculado: <strong>{(parseFloat(newRecord.weight) / Math.pow(parseFloat(newRecord.height) / 100, 2)).toFixed(1)}</strong>
                </p>
              )}

              <Separator />
              <div>
                <Label>Evolução / Anotações</Label>
                <Textarea rows={4} placeholder="Descreva a evolução clínica..." value={newRecord.notes} onChange={e => setNewRecord(p => ({ ...p, notes: e.target.value }))} />
              </div>
              <div>
                <Label>Diagnóstico</Label>
                <Input placeholder="CID-10 ou descrição" value={newRecord.diagnosis} onChange={e => setNewRecord(p => ({ ...p, diagnosis: e.target.value }))} />
              </div>
              <div>
                <Label>Plano / Conduta</Label>
                <Textarea rows={3} placeholder="Plano terapêutico..." value={newRecord.plan} onChange={e => setNewRecord(p => ({ ...p, plan: e.target.value }))} />
              </div>

              <Button onClick={handleCreate} className="w-full">Salvar Prontuário</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Timeline */}
      {loading ? (
        <div className="flex justify-center py-10">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
        </div>
      ) : records.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Nenhum registro de prontuário. Clique em "Novo Registro" para começar.
          </CardContent>
        </Card>
      ) : (
        <div className="relative pl-6 border-l-2 border-primary/20 space-y-4">
          {records.map((rec) => {
            const content = rec.content as any;
            return (
              <div key={rec.id} className="relative">
                <div className="absolute -left-[25px] top-2 h-3 w-3 rounded-full bg-primary border-2 border-background" />
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {recordTypeLabel[rec.record_type] || rec.record_type}
                        </Badge>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {format(new Date(rec.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        </span>
                      </div>
                      {rec.signed_at && (
                        <Badge className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                          <Lock className="h-3 w-3 mr-1" /> Assinado
                        </Badge>
                      )}
                    </div>
                    {rec.health_professionals && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                        <Stethoscope className="h-3 w-3" />
                        {rec.health_professionals.full_name}
                        {rec.health_professionals.specialty && ` — ${rec.health_professionals.specialty}`}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* Vital signs */}
                    {(content?.weight || content?.height || content?.blood_pressure || content?.heart_rate) && (
                      <div className="flex flex-wrap gap-3">
                        {content.weight && (
                          <span className="text-xs bg-muted px-2 py-1 rounded flex items-center gap-1">
                            <Weight className="h-3 w-3" /> {content.weight} kg
                          </span>
                        )}
                        {content.height && (
                          <span className="text-xs bg-muted px-2 py-1 rounded flex items-center gap-1">
                            <Ruler className="h-3 w-3" /> {content.height} cm
                          </span>
                        )}
                        {content.bmi && (
                          <span className="text-xs bg-muted px-2 py-1 rounded">
                            IMC: {content.bmi}
                          </span>
                        )}
                        {content.blood_pressure && (
                          <span className="text-xs bg-muted px-2 py-1 rounded flex items-center gap-1">
                            <Heart className="h-3 w-3" /> PA: {content.blood_pressure}
                          </span>
                        )}
                        {content.heart_rate && (
                          <span className="text-xs bg-muted px-2 py-1 rounded">
                            FC: {content.heart_rate} bpm
                          </span>
                        )}
                      </div>
                    )}
                    {content?.notes && (
                      <div>
                        <p className="text-[10px] uppercase font-semibold text-muted-foreground mb-1">Evolução</p>
                        <p className="text-sm text-foreground whitespace-pre-wrap">{content.notes}</p>
                      </div>
                    )}
                    {content?.diagnosis && (
                      <div>
                        <p className="text-[10px] uppercase font-semibold text-muted-foreground mb-1">Diagnóstico</p>
                        <p className="text-sm text-foreground">{content.diagnosis}</p>
                      </div>
                    )}
                    {content?.plan && (
                      <div>
                        <p className="text-[10px] uppercase font-semibold text-muted-foreground mb-1">Conduta</p>
                        <p className="text-sm text-foreground whitespace-pre-wrap">{content.plan}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
