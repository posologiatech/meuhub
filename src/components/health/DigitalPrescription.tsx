import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { usePatient } from "@/contexts/PatientContext";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Pill, Plus, Trash2, Printer, FileText, AlertTriangle, Shield, Save, BookTemplate, Share2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Separator } from "@/components/ui/separator";
import MedicationSearch from "./MedicationSearch";
import DigitalSignature from "./DigitalSignature";

// Known drug interactions for AI PRM validation
const INTERACTIONS: Record<string, { drugs: string[]; severity: "alta" | "moderada" | "baixa"; description: string }[]> = {
  "Clonazepam": [
    { drugs: ["Fluoxetina", "Sertralina", "Prozac", "Zoloft"], severity: "moderada", description: "Aumento do efeito sedativo. Monitorar sonolência excessiva." },
    { drugs: ["Lorazepam", "Rivotril"], severity: "alta", description: "Uso concomitante de benzodiazepínicos aumenta risco de depressão respiratória." },
  ],
  "Losartana Potássica": [
    { drugs: ["Enalapril"], severity: "alta", description: "Duplo bloqueio do SRAA. Risco de hipotensão, hipercalemia e insuficiência renal." },
    { drugs: ["AAS"], severity: "moderada", description: "AAS pode reduzir o efeito anti-hipertensivo da Losartana." },
  ],
  "Metformina": [
    { drugs: ["Prednisona", "Dexametasona"], severity: "moderada", description: "Corticosteroides podem aumentar a glicemia, antagonizando o efeito da Metformina." },
  ],
  "Fluoxetina": [
    { drugs: ["Sertralina", "Zoloft"], severity: "alta", description: "Não combinar dois ISRSs. Risco de Síndrome Serotoninérgica." },
    { drugs: ["Clonazepam", "Rivotril", "Lorazepam"], severity: "moderada", description: "Aumento do efeito sedativo dos benzodiazepínicos." },
  ],
  "Sinvastatina": [
    { drugs: ["Anlodipino"], severity: "moderada", description: "Anlodipino pode aumentar níveis de Sinvastatina. Limitar dose a 20mg/dia." },
  ],
};

interface MedItem {
  medication_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  notes: string;
  type?: string;
}

interface PRMAlert {
  severity: "alta" | "moderada" | "baixa";
  title: string;
  description: string;
}

export default function DigitalPrescription() {
  const { user } = useAuth();
  const { patients, selectedPatientId } = usePatient();
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [selectedProfessional, setSelectedProfessional] = useState("");
  const [items, setItems] = useState<MedItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [prescriptionType, setPrescriptionType] = useState<"simple" | "special">("simple");
  const [prmAlerts, setPrmAlerts] = useState<PRMAlert[]>([]);
  const [signDialogOpen, setSignDialogOpen] = useState(false);
  const [lastPrescriptionId, setLastPrescriptionId] = useState("");
  const [activeTab, setActiveTab] = useState("prescription");
  const [savedPrescriptions, setSavedPrescriptions] = useState<any[]>([]);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      supabase.from("health_professionals").select("*").eq("user_id", user.id).then(({ data }) => setProfessionals(data || []));
      fetchSavedPrescriptions();
    }
  }, [user]);

  const fetchSavedPrescriptions = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("prescriptions")
      .select("*, prescription_items(*), health_professionals(full_name, specialty)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    setSavedPrescriptions(data || []);
  };

  const selectedPatient = patients.find((p) => p.id === selectedPatientId);
  const professional = professionals.find((p) => p.id === selectedProfessional);

  const addItem = () => setItems([...items, { medication_name: "", dosage: "", frequency: "", duration: "", notes: "", type: "" }]);

  const addFromSearch = (med: { name: string; presentation: string; type: string }) => {
    setItems([...items, {
      medication_name: `${med.name} ${med.presentation}`,
      dosage: "",
      frequency: "",
      duration: "",
      notes: "",
      type: med.type,
    }]);
  };

  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: keyof MedItem, value: string) => {
    const updated = [...items];
    updated[i] = { ...updated[i], [field]: value };
    setItems(updated);
  };

  // PRM validation
  const validatePRM = () => {
    const alerts: PRMAlert[] = [];
    const medNames = items.map((i) => i.medication_name.split(" ")[0]);

    for (const [drug, interactions] of Object.entries(INTERACTIONS)) {
      const hasDrug = medNames.some((m) => m.toLowerCase() === drug.toLowerCase());
      if (!hasDrug) continue;

      for (const interaction of interactions) {
        const hasInteraction = medNames.some((m) =>
          interaction.drugs.some((d) => d.toLowerCase() === m.toLowerCase())
        );
        if (hasInteraction) {
          alerts.push({
            severity: interaction.severity,
            title: `Interação: ${drug} + ${interaction.drugs.find((d) => medNames.some((m) => m.toLowerCase() === d.toLowerCase()))}`,
            description: interaction.description,
          });
        }
      }
    }

    // Check for missing info
    for (const item of items) {
      if (item.medication_name && !item.dosage) {
        alerts.push({ severity: "baixa", title: `Dosagem ausente: ${item.medication_name.split(" ")[0]}`, description: "Informe a dosagem para evitar erros de administração." });
      }
      if (item.medication_name && !item.frequency) {
        alerts.push({ severity: "baixa", title: `Frequência ausente: ${item.medication_name.split(" ")[0]}`, description: "A frequência de uso é essencial para a prescrição." });
      }
    }

    // Controlled substance check
    const controlled = items.filter((i) => i.medication_name.match(/clonazepam|lorazepam|rivotril|diazepam/i));
    if (controlled.length > 0 && prescriptionType === "simple") {
      alerts.push({
        severity: "alta",
        title: "Medicamento controlado em receita simples",
        description: `${controlled.map((c) => c.medication_name.split(" ")[0]).join(", ")} requer receituário especial (B1/B2).`,
      });
    }

    setPrmAlerts(alerts);
    return alerts;
  };

  useEffect(() => {
    if (items.length > 0 && items.some((i) => i.medication_name)) {
      const timer = setTimeout(validatePRM, 500);
      return () => clearTimeout(timer);
    } else {
      setPrmAlerts([]);
    }
  }, [items, prescriptionType]);

  const handleSave = async () => {
    if (!selectedPatientId) { toast({ title: "Selecione um paciente", variant: "destructive" }); return; }
    if (items.every((i) => !i.medication_name)) { toast({ title: "Adicione pelo menos um medicamento", variant: "destructive" }); return; }

    const highAlerts = prmAlerts.filter((a) => a.severity === "alta");
    if (highAlerts.length > 0) {
      const confirmed = window.confirm(`⚠️ Existem ${highAlerts.length} alerta(s) de alta severidade:\n\n${highAlerts.map((a) => a.title).join("\n")}\n\nDeseja continuar mesmo assim?`);
      if (!confirmed) return;
    }

    setSaving(true);
    const { data: prescription, error } = await supabase.from("prescriptions").insert({
      patient_id: selectedPatientId,
      user_id: user!.id,
      professional_id: selectedProfessional || null,
    }).select().single();

    if (error || !prescription) {
      toast({ title: "Erro ao salvar", description: error?.message, variant: "destructive" });
      setSaving(false);
      return;
    }

    const validItems = items.filter((i) => i.medication_name);
    if (validItems.length > 0) {
      await supabase.from("prescription_items").insert(
        validItems.map((i) => ({
          medication_name: i.medication_name,
          dosage: i.dosage,
          frequency: i.frequency,
          duration: i.duration,
          notes: i.notes,
          prescription_id: prescription.id,
        }))
      );
    }

    toast({ title: "Receita salva com sucesso!" });
    setLastPrescriptionId(prescription.id);
    setSaving(false);
    fetchSavedPrescriptions();
  };

  const handlePrint = () => {
    if (printRef.current) {
      const w = window.open("", "_blank");
      if (w) {
        w.document.write(`<html><head><title>Receituário</title><style>
          body{font-family:Arial,sans-serif;padding:40px;max-width:700px;margin:0 auto;}
          h1{font-size:18px;text-align:center;margin-bottom:4px;}
          .subtitle{text-align:center;font-size:12px;color:#666;margin-bottom:24px;}
          .info{font-size:13px;margin-bottom:16px;}
          .med{border:1px solid #ddd;padding:12px;margin-bottom:8px;border-radius:6px;}
          .med-name{font-weight:bold;font-size:14px;}
          .med-detail{font-size:12px;color:#444;}
          .footer{margin-top:48px;text-align:center;font-size:11px;color:#999;}
          .signature{margin-top:60px;text-align:center;border-top:1px solid #333;padding-top:8px;width:250px;margin-left:auto;margin-right:auto;}
          .type-badge{display:inline-block;padding:2px 8px;border-radius:3px;font-size:10px;margin-bottom:8px;}
          .special{background:#fef3c7;color:#92400e;border:1px solid #f59e0b;}
          .simple{background:#dbeafe;color:#1e40af;border:1px solid #3b82f6;}
        </style></head><body>`);
        w.document.write(printRef.current.innerHTML);
        w.document.write("</body></html>");
        w.document.close();
        w.print();
      }
    }
  };

  const severityColor = (s: string) => {
    switch (s) {
      case "alta": return "bg-destructive/10 text-destructive border-destructive/20";
      case "moderada": return "bg-amber-500/10 text-amber-700 border-amber-500/20";
      default: return "bg-blue-500/10 text-blue-700 border-blue-500/20";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Pill className="h-6 w-6 text-primary" /> Prescrição Eletrônica
        </h1>
        <p className="text-sm text-muted-foreground">Prescreva com base de medicamentos e validação de IA</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="prescription" className="text-xs gap-1"><Pill className="h-3.5 w-3.5" /> Nova Prescrição</TabsTrigger>
          <TabsTrigger value="history" className="text-xs gap-1"><BookTemplate className="h-3.5 w-3.5" /> Histórico</TabsTrigger>
        </TabsList>

        <TabsContent value="prescription" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Form */}
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm">Dados da Receita</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label className="text-xs">Paciente</Label>
                    <p className="text-sm font-medium">{selectedPatient?.full_name || "Selecione na sidebar"}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Profissional</Label>
                      <Select value={selectedProfessional} onValueChange={setSelectedProfessional}>
                        <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                        <SelectContent>
                          {professionals.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Tipo de Receita</Label>
                      <Select value={prescriptionType} onValueChange={(v) => setPrescriptionType(v as any)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="simple">Receita Simples</SelectItem>
                          <SelectItem value="special">Receita Especial (Controlados)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Medication Search */}
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm">Buscar Medicamento</CardTitle></CardHeader>
                <CardContent>
                  <MedicationSearch onSelect={addFromSearch} />
                </CardContent>
              </Card>

              {/* PRM Alerts */}
              {prmAlerts.length > 0 && (
                <Card className="border-amber-500/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-amber-700">
                      <AlertTriangle className="h-4 w-4" /> Alertas PRM ({prmAlerts.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {prmAlerts.map((alert, i) => (
                      <div key={i} className={`flex items-start gap-2 p-2 rounded border text-xs ${severityColor(alert.severity)}`}>
                        <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                        <div>
                          <p className="font-semibold">{alert.title}</p>
                          <p className="opacity-80">{alert.description}</p>
                        </div>
                        <Badge variant="outline" className={`text-[9px] shrink-0 ${severityColor(alert.severity)}`}>
                          {alert.severity}
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Medication Items */}
              <Card>
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="text-sm">Medicamentos ({items.length})</CardTitle>
                  <Button size="sm" variant="ghost" onClick={addItem}><Plus className="h-4 w-4 mr-1" /> Manual</Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {items.length === 0 && (
                    <p className="text-xs text-center text-muted-foreground py-4">
                      Use a busca acima ou adicione manualmente
                    </p>
                  )}
                  {items.map((item, i) => (
                    <div key={i} className="space-y-2 p-3 rounded-lg border bg-muted/20">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-muted-foreground">#{i + 1}</span>
                          {item.type && (
                            <Badge variant="outline" className="text-[9px]">{item.type}</Badge>
                          )}
                        </div>
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => removeItem(i)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                      <Input placeholder="Medicamento" value={item.medication_name} onChange={(e) => updateItem(i, "medication_name", e.target.value)} />
                      <div className="grid grid-cols-3 gap-2">
                        <Input placeholder="Dosagem" className="text-sm" value={item.dosage} onChange={(e) => updateItem(i, "dosage", e.target.value)} />
                        <Input placeholder="Frequência" className="text-sm" value={item.frequency} onChange={(e) => updateItem(i, "frequency", e.target.value)} />
                        <Input placeholder="Duração" className="text-sm" value={item.duration} onChange={(e) => updateItem(i, "duration", e.target.value)} />
                      </div>
                      <Input placeholder="Observações" className="text-sm" value={item.notes} onChange={(e) => updateItem(i, "notes", e.target.value)} />
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="flex gap-2">
                <Button onClick={handleSave} disabled={saving} className="flex-1">
                  <Save className="h-4 w-4 mr-2" /> Salvar
                </Button>
                {lastPrescriptionId && (
                  <Button variant="outline" onClick={() => { setSignDialogOpen(true); }}>
                    <Shield className="h-4 w-4 mr-1" /> Assinar
                  </Button>
                )}
                <Button variant="outline" onClick={handlePrint}>
                  <Printer className="h-4 w-4 mr-1" /> Imprimir
                </Button>
              </div>
            </div>

            {/* Preview */}
            <Card className="h-fit sticky top-4">
              <CardHeader className="pb-3"><CardTitle className="text-sm">Pré-visualização</CardTitle></CardHeader>
              <CardContent>
                <div ref={printRef} className="p-6 bg-white text-black rounded-lg border min-h-[500px]">
                  <h1 style={{ fontSize: 18, textAlign: "center", marginBottom: 4 }}>
                    {professional?.clinic_name || "HealthCenter"}
                  </h1>
                  <div style={{ textAlign: "center", fontSize: 12, color: "#666", marginBottom: 16 }}>
                    {professional ? `${professional.full_name} — CRM ${professional.crm_number || "N/A"} — ${professional.specialty || ""}` : "Profissional não selecionado"}
                    <br />{professional?.clinic_address || ""}
                  </div>
                  <div className={prescriptionType === "special" ? "special type-badge" : "simple type-badge"} style={{ textAlign: "center", display: "block", margin: "0 auto 16px", width: "fit-content", padding: "2px 12px", borderRadius: 3, fontSize: 11 }}>
                    {prescriptionType === "special" ? "⚠️ RECEITUÁRIO ESPECIAL" : "RECEITUÁRIO SIMPLES"}
                  </div>
                  <Separator className="my-3" />
                  <div style={{ fontSize: 13, marginBottom: 16 }}>
                    <strong>Paciente:</strong> {selectedPatient?.full_name || "—"}<br />
                    <strong>Data:</strong> {format(new Date(), "dd/MM/yyyy")}
                  </div>
                  <Separator className="my-3" />
                  {items.filter((i) => i.medication_name).map((item, i) => (
                    <div key={i} style={{ border: "1px solid #ddd", padding: 12, marginBottom: 8, borderRadius: 6 }}>
                      <div style={{ fontWeight: "bold", fontSize: 14 }}>{i + 1}. {item.medication_name}</div>
                      <div style={{ fontSize: 12, color: "#444" }}>
                        {[item.dosage, item.frequency, item.duration].filter(Boolean).join(" — ")}
                        {item.notes && <><br /><em>{item.notes}</em></>}
                      </div>
                    </div>
                  ))}
                  {items.every((i) => !i.medication_name) && (
                    <p style={{ color: "#999", textAlign: "center", padding: 40 }}>Adicione medicamentos</p>
                  )}
                  <div style={{ marginTop: 60, textAlign: "center", borderTop: "1px solid #333", paddingTop: 8, width: 250, marginLeft: "auto", marginRight: "auto" }}>
                    {professional?.full_name || "Assinatura do Profissional"}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <div className="space-y-3">
            {savedPrescriptions.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  Nenhuma prescrição salva ainda.
                </CardContent>
              </Card>
            ) : (
              savedPrescriptions.map((rx) => (
                <Card key={rx.id}>
                  <CardContent className="py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">
                          {format(new Date(rx.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                        </p>
                        {rx.health_professionals && (
                          <p className="text-xs text-muted-foreground">
                            {rx.health_professionals.full_name}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {rx.prescription_items?.length || 0} itens
                        </Badge>
                        {rx.signed_at && (
                          <Badge className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                            Assinada
                          </Badge>
                        )}
                      </div>
                    </div>
                    {rx.prescription_items && rx.prescription_items.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {rx.prescription_items.map((item: any) => (
                          <Badge key={item.id} variant="secondary" className="text-[10px]">
                            {item.medication_name}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      <DigitalSignature
        open={signDialogOpen}
        onOpenChange={setSignDialogOpen}
        documentType="prescription"
        documentId={lastPrescriptionId}
        onSigned={fetchSavedPrescriptions}
      />
    </div>
  );
}
