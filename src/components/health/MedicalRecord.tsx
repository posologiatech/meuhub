import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  FileText, Plus, Clock, Stethoscope, Lock, Weight, Ruler, Heart,
  Settings2, Paperclip, Shield, Printer, Filter, Share2, Tag,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import RecordFieldsEditor, { type RecordTemplate, type TemplateField } from "./RecordFieldsEditor";
import RecordAttachments from "./RecordAttachments";
import DigitalSignature from "./DigitalSignature";

interface MedRecord {
  id: string;
  record_type: string;
  content: any;
  signed_at: string | null;
  signature_hash: string | null;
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
  const [activeTab, setActiveTab] = useState("timeline");
  const [filterType, setFilterType] = useState("all");
  const [signDialogOpen, setSignDialogOpen] = useState(false);
  const [signDocId, setSignDocId] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<RecordTemplate | null>(null);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const [newRecord, setNewRecord] = useState({
    record_type: "consultation",
    professional_id: "",
    weight: "",
    height: "",
    blood_pressure: "",
    heart_rate: "",
    temperature: "",
    spo2: "",
    notes: "",
    diagnosis: "",
    plan: "",
  });

  // Patient tags
  const [tags, setTags] = useState<any[]>([]);
  const [newTag, setNewTag] = useState("");
  const [tagColor, setTagColor] = useState("#6366f1");

  useEffect(() => {
    if (user && selectedPatientId) {
      fetchRecords();
      fetchProfessionals();
      fetchTags();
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

  const fetchTags = async () => {
    if (!selectedPatientId) return;
    const { data } = await supabase
      .from("patient_tags")
      .select("*")
      .eq("patient_id", selectedPatientId)
      .eq("user_id", user!.id);
    setTags(data || []);
  };

  const addTag = async () => {
    if (!newTag.trim() || !selectedPatientId) return;
    await supabase.from("patient_tags").insert({
      patient_id: selectedPatientId,
      user_id: user!.id,
      label: newTag.trim(),
      color: tagColor,
    });
    setNewTag("");
    fetchTags();
  };

  const removeTag = async (id: string) => {
    await supabase.from("patient_tags").delete().eq("id", id);
    fetchTags();
  };

  const handleCreate = async () => {
    if (!selectedPatientId) return;
    const content: any = {
      weight: newRecord.weight,
      height: newRecord.height,
      blood_pressure: newRecord.blood_pressure,
      heart_rate: newRecord.heart_rate,
      temperature: newRecord.temperature,
      spo2: newRecord.spo2,
      bmi: newRecord.weight && newRecord.height
        ? (parseFloat(newRecord.weight) / Math.pow(parseFloat(newRecord.height) / 100, 2)).toFixed(1)
        : "",
      notes: newRecord.notes,
      diagnosis: newRecord.diagnosis,
      plan: newRecord.plan,
    };

    // Add custom template fields
    if (selectedTemplate) {
      content.template_name = selectedTemplate.name;
      content.custom_fields = customFieldValues;
    }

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
      resetForm();
      fetchRecords();
    }
  };

  const resetForm = () => {
    setNewRecord({ record_type: "consultation", professional_id: "", weight: "", height: "", blood_pressure: "", heart_rate: "", temperature: "", spo2: "", notes: "", diagnosis: "", plan: "" });
    setSelectedTemplate(null);
    setCustomFieldValues({});
  };

  const handleSignRecord = (id: string) => {
    setSignDocId(id);
    setSignDialogOpen(true);
  };

  const handlePrintRecord = (rec: MedRecord) => {
    const content = rec.content as any;
    const prof = rec.health_professionals;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Prontuário</title><style>
      body{font-family:Arial,sans-serif;padding:40px;max-width:700px;margin:0 auto;font-size:13px;}
      h1{font-size:16px;text-align:center;} .section{margin:16px 0;} .label{font-weight:bold;font-size:11px;color:#666;text-transform:uppercase;}
      .vitals{display:flex;gap:16px;flex-wrap:wrap;} .vital{background:#f5f5f5;padding:6px 12px;border-radius:4px;}
    </style></head><body>`);
    w.document.write(`<h1>Prontuário Médico</h1>`);
    w.document.write(`<p><strong>Paciente:</strong> ${selectedPatient?.full_name || "—"}</p>`);
    if (prof) w.document.write(`<p><strong>Profissional:</strong> ${prof.full_name}${prof.specialty ? ` — ${prof.specialty}` : ""}</p>`);
    w.document.write(`<p><strong>Data:</strong> ${format(new Date(rec.created_at), "dd/MM/yyyy HH:mm")}</p><hr/>`);
    if (content.weight || content.height || content.blood_pressure) {
      w.document.write(`<div class="section"><div class="label">Sinais Vitais</div><div class="vitals">`);
      if (content.weight) w.document.write(`<div class="vital">Peso: ${content.weight}kg</div>`);
      if (content.height) w.document.write(`<div class="vital">Altura: ${content.height}cm</div>`);
      if (content.bmi) w.document.write(`<div class="vital">IMC: ${content.bmi}</div>`);
      if (content.blood_pressure) w.document.write(`<div class="vital">PA: ${content.blood_pressure}</div>`);
      if (content.heart_rate) w.document.write(`<div class="vital">FC: ${content.heart_rate}bpm</div>`);
      w.document.write(`</div></div>`);
    }
    if (content.notes) w.document.write(`<div class="section"><div class="label">Evolução</div><p>${content.notes}</p></div>`);
    if (content.diagnosis) w.document.write(`<div class="section"><div class="label">Diagnóstico</div><p>${content.diagnosis}</p></div>`);
    if (content.plan) w.document.write(`<div class="section"><div class="label">Conduta</div><p>${content.plan}</p></div>`);
    if (rec.signed_at) w.document.write(`<p style="margin-top:40px;font-size:10px;color:#999;">Assinado digitalmente em ${format(new Date(rec.signed_at), "dd/MM/yyyy HH:mm")}${rec.signature_hash ? ` — Hash: ${rec.signature_hash.slice(0, 16)}` : ""}</p>`);
    w.document.write(`</body></html>`);
    w.document.close();
    w.print();
  };

  const recordTypeLabel: Record<string, string> = {
    consultation: "Consulta",
    return_visit: "Retorno",
    first_visit: "Primeira Consulta",
    emergency: "Emergência",
    procedure: "Procedimento",
  };

  const filteredRecords = filterType === "all"
    ? records
    : records.filter((r) => r.record_type === filterType);

  const renderCustomField = (field: TemplateField) => {
    const value = customFieldValues[field.id] || "";
    switch (field.type) {
      case "text":
        return <Input className="h-8 text-sm" value={value} onChange={(e) => setCustomFieldValues((p) => ({ ...p, [field.id]: e.target.value }))} />;
      case "textarea":
        return <Textarea rows={3} className="text-sm" value={value} onChange={(e) => setCustomFieldValues((p) => ({ ...p, [field.id]: e.target.value }))} />;
      case "number":
        return <Input type="number" className="h-8 text-sm" value={value} onChange={(e) => setCustomFieldValues((p) => ({ ...p, [field.id]: e.target.value }))} />;
      case "boolean":
        return (
          <div className="flex items-center gap-2">
            <Checkbox checked={!!value} onCheckedChange={(c) => setCustomFieldValues((p) => ({ ...p, [field.id]: c }))} />
            <span className="text-sm">{value ? "Sim" : "Não"}</span>
          </div>
        );
      case "select":
        return (
          <Select value={value} onValueChange={(v) => setCustomFieldValues((p) => ({ ...p, [field.id]: v }))}>
            <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
            <SelectContent>
              {(field.options || []).filter(Boolean).map((opt) => (
                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case "date":
        return <Input type="date" className="h-8 text-sm" value={value} onChange={(e) => setCustomFieldValues((p) => ({ ...p, [field.id]: e.target.value }))} />;
      case "bmi_calc":
        return <p className="text-sm text-muted-foreground">IMC será calculado automaticamente</p>;
      default:
        return <Input className="h-8 text-sm" value={value} onChange={(e) => setCustomFieldValues((p) => ({ ...p, [field.id]: e.target.value }))} />;
    }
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
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {tags.map((t) => (
                <Badge
                  key={t.id}
                  variant="outline"
                  className="text-[10px] cursor-pointer"
                  style={{ borderColor: t.color, color: t.color }}
                  onClick={() => removeTag(t.id)}
                >
                  <Tag className="h-2.5 w-2.5 mr-0.5" /> {t.label} ×
                </Badge>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <div className="flex items-center gap-1">
            <Input
              placeholder="Nova tag..."
              className="h-8 w-24 text-xs"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTag()}
            />
            <input type="color" value={tagColor} onChange={(e) => setTagColor(e.target.value)} className="h-6 w-6 rounded cursor-pointer" />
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
                    <Label className="text-xs">Tipo</Label>
                    <Select value={newRecord.record_type} onValueChange={(v) => setNewRecord((p) => ({ ...p, record_type: v }))}>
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
                    <Label className="text-xs">Profissional</Label>
                    <Select value={newRecord.professional_id} onValueChange={(v) => setNewRecord((p) => ({ ...p, professional_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {professionals.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Separator />
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sinais Vitais</p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  <div>
                    <Label className="text-[10px]">Peso (kg)</Label>
                    <Input type="number" placeholder="70" className="h-8 text-sm" value={newRecord.weight} onChange={(e) => setNewRecord((p) => ({ ...p, weight: e.target.value }))} />
                  </div>
                  <div>
                    <Label className="text-[10px]">Altura (cm)</Label>
                    <Input type="number" placeholder="170" className="h-8 text-sm" value={newRecord.height} onChange={(e) => setNewRecord((p) => ({ ...p, height: e.target.value }))} />
                  </div>
                  <div>
                    <Label className="text-[10px]">PA (mmHg)</Label>
                    <Input placeholder="120/80" className="h-8 text-sm" value={newRecord.blood_pressure} onChange={(e) => setNewRecord((p) => ({ ...p, blood_pressure: e.target.value }))} />
                  </div>
                  <div>
                    <Label className="text-[10px]">FC (bpm)</Label>
                    <Input type="number" placeholder="72" className="h-8 text-sm" value={newRecord.heart_rate} onChange={(e) => setNewRecord((p) => ({ ...p, heart_rate: e.target.value }))} />
                  </div>
                  <div>
                    <Label className="text-[10px]">Temp (°C)</Label>
                    <Input type="number" step="0.1" placeholder="36.5" className="h-8 text-sm" value={newRecord.temperature} onChange={(e) => setNewRecord((p) => ({ ...p, temperature: e.target.value }))} />
                  </div>
                  <div>
                    <Label className="text-[10px]">SpO2 (%)</Label>
                    <Input type="number" placeholder="98" className="h-8 text-sm" value={newRecord.spo2} onChange={(e) => setNewRecord((p) => ({ ...p, spo2: e.target.value }))} />
                  </div>
                </div>
                {newRecord.weight && newRecord.height && (
                  <p className="text-xs text-muted-foreground">
                    IMC: <strong>{(parseFloat(newRecord.weight) / Math.pow(parseFloat(newRecord.height) / 100, 2)).toFixed(1)}</strong>
                  </p>
                )}

                {/* Custom template fields */}
                {selectedTemplate && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Campos: {selectedTemplate.name}
                      </p>
                      <Button size="sm" variant="ghost" className="text-xs h-6" onClick={() => setSelectedTemplate(null)}>
                        Remover modelo
                      </Button>
                    </div>
                    <div className="space-y-3">
                      {selectedTemplate.fields.map((field) => (
                        <div key={field.id}>
                          <Label className="text-xs">{field.label}</Label>
                          {renderCustomField(field)}
                        </div>
                      ))}
                    </div>
                  </>
                )}

                <Separator />
                <div>
                  <Label className="text-xs">Evolução / Anotações</Label>
                  <Textarea rows={4} placeholder="Descreva a evolução clínica..." value={newRecord.notes} onChange={(e) => setNewRecord((p) => ({ ...p, notes: e.target.value }))} />
                </div>
                <div>
                  <Label className="text-xs">Diagnóstico</Label>
                  <Input placeholder="CID-10 ou descrição" value={newRecord.diagnosis} onChange={(e) => setNewRecord((p) => ({ ...p, diagnosis: e.target.value }))} />
                </div>
                <div>
                  <Label className="text-xs">Plano / Conduta</Label>
                  <Textarea rows={3} placeholder="Plano terapêutico..." value={newRecord.plan} onChange={(e) => setNewRecord((p) => ({ ...p, plan: e.target.value }))} />
                </div>

                <Button onClick={handleCreate} className="w-full">Salvar Prontuário</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Tabs: Timeline | Templates | Attachments */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="timeline" className="text-xs gap-1"><Clock className="h-3.5 w-3.5" /> Timeline</TabsTrigger>
          <TabsTrigger value="templates" className="text-xs gap-1"><Settings2 className="h-3.5 w-3.5" /> Modelos</TabsTrigger>
          <TabsTrigger value="attachments" className="text-xs gap-1"><Paperclip className="h-3.5 w-3.5" /> Anexos</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="mt-4">
          {/* Filter */}
          <div className="flex items-center gap-2 mb-4">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-40 h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="first_visit">Primeira Consulta</SelectItem>
                <SelectItem value="consultation">Consulta</SelectItem>
                <SelectItem value="return_visit">Retorno</SelectItem>
                <SelectItem value="emergency">Emergência</SelectItem>
                <SelectItem value="procedure">Procedimento</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">{filteredRecords.length} registros</span>
          </div>

          {loading ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
            </div>
          ) : filteredRecords.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                Nenhum registro. Clique em "Novo Registro" para começar.
              </CardContent>
            </Card>
          ) : (
            <div className="relative pl-6 border-l-2 border-primary/20 space-y-4">
              {filteredRecords.map((rec) => {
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
                          <div className="flex items-center gap-1">
                            {rec.signed_at ? (
                              <Badge className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                                <Lock className="h-3 w-3 mr-1" /> Assinado
                              </Badge>
                            ) : (
                              <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => handleSignRecord(rec.id)}>
                                <Shield className="h-3 w-3 mr-1" /> Assinar
                              </Button>
                            )}
                            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handlePrintRecord(rec)}>
                              <Printer className="h-3 w-3" />
                            </Button>
                          </div>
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
                        {(content?.weight || content?.height || content?.blood_pressure || content?.heart_rate) && (
                          <div className="flex flex-wrap gap-2">
                            {content.weight && <span className="text-xs bg-muted px-2 py-1 rounded flex items-center gap-1"><Weight className="h-3 w-3" /> {content.weight} kg</span>}
                            {content.height && <span className="text-xs bg-muted px-2 py-1 rounded flex items-center gap-1"><Ruler className="h-3 w-3" /> {content.height} cm</span>}
                            {content.bmi && <span className="text-xs bg-muted px-2 py-1 rounded">IMC: {content.bmi}</span>}
                            {content.blood_pressure && <span className="text-xs bg-muted px-2 py-1 rounded flex items-center gap-1"><Heart className="h-3 w-3" /> PA: {content.blood_pressure}</span>}
                            {content.heart_rate && <span className="text-xs bg-muted px-2 py-1 rounded">FC: {content.heart_rate} bpm</span>}
                            {content.temperature && <span className="text-xs bg-muted px-2 py-1 rounded">T: {content.temperature}°C</span>}
                            {content.spo2 && <span className="text-xs bg-muted px-2 py-1 rounded">SpO2: {content.spo2}%</span>}
                          </div>
                        )}
                        {content?.template_name && (
                          <Badge variant="secondary" className="text-[10px]">Modelo: {content.template_name}</Badge>
                        )}
                        {content?.custom_fields && Object.keys(content.custom_fields).length > 0 && (
                          <div className="grid grid-cols-2 gap-2">
                            {Object.entries(content.custom_fields).map(([key, val]) => (
                              <div key={key} className="text-xs">
                                <span className="text-muted-foreground">{key}:</span>{" "}
                                <span className="font-medium">{String(val)}</span>
                              </div>
                            ))}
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
        </TabsContent>

        <TabsContent value="templates" className="mt-4">
          <RecordFieldsEditor
            onSelectTemplate={(t) => {
              setSelectedTemplate(t);
              setCustomFieldValues({});
              setActiveTab("timeline");
              setDialogOpen(true);
              toast({ title: `Modelo "${t.name}" selecionado` });
            }}
          />
        </TabsContent>

        <TabsContent value="attachments" className="mt-4">
          {selectedPatientId ? (
            <RecordAttachments patientId={selectedPatientId} />
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Selecione um paciente para gerenciar anexos.
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Digital Signature Dialog */}
      <DigitalSignature
        open={signDialogOpen}
        onOpenChange={setSignDialogOpen}
        documentType="medical_record"
        documentId={signDocId}
        onSigned={fetchRecords}
      />
    </div>
  );
}
