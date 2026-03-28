import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePatient } from "@/contexts/PatientContext";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Pill, Plus, Trash2, Printer, FileText } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useEffect } from "react";
import { Separator } from "@/components/ui/separator";

interface MedItem {
  medication_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  notes: string;
}

export default function DigitalPrescription() {
  const { user } = useAuth();
  const { patients, selectedPatientId } = usePatient();
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [selectedProfessional, setSelectedProfessional] = useState("");
  const [items, setItems] = useState<MedItem[]>([{ medication_name: "", dosage: "", frequency: "", duration: "", notes: "" }]);
  const [saving, setSaving] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      supabase.from("health_professionals").select("*").eq("user_id", user.id).then(({ data }) => setProfessionals(data || []));
    }
  }, [user]);

  const selectedPatient = patients.find(p => p.id === selectedPatientId);
  const professional = professionals.find(p => p.id === selectedProfessional);

  const addItem = () => setItems([...items, { medication_name: "", dosage: "", frequency: "", duration: "", notes: "" }]);
  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: keyof MedItem, value: string) => {
    const updated = [...items];
    updated[i] = { ...updated[i], [field]: value };
    setItems(updated);
  };

  const handleSave = async () => {
    if (!selectedPatientId) { toast({ title: "Selecione um paciente", variant: "destructive" }); return; }
    if (items.every(i => !i.medication_name)) { toast({ title: "Adicione pelo menos um medicamento", variant: "destructive" }); return; }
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
    const validItems = items.filter(i => i.medication_name);
    if (validItems.length > 0) {
      await supabase.from("prescription_items").insert(
        validItems.map(i => ({ ...i, prescription_id: prescription.id }))
      );
    }
    toast({ title: "Receita salva com sucesso!" });
    setSaving(false);
  };

  const handlePrint = () => {
    if (printRef.current) {
      const w = window.open("", "_blank");
      if (w) {
        w.document.write(`<html><head><title>Receituário</title><style>
          body { font-family: Arial, sans-serif; padding: 40px; max-width: 700px; margin: 0 auto; }
          h1 { font-size: 18px; text-align: center; margin-bottom: 4px; }
          .subtitle { text-align: center; font-size: 12px; color: #666; margin-bottom: 24px; }
          .info { font-size: 13px; margin-bottom: 16px; }
          .med { border: 1px solid #ddd; padding: 12px; margin-bottom: 8px; border-radius: 6px; }
          .med-name { font-weight: bold; font-size: 14px; }
          .med-detail { font-size: 12px; color: #444; }
          .footer { margin-top: 48px; text-align: center; font-size: 11px; color: #999; }
          .signature { margin-top: 60px; text-align: center; border-top: 1px solid #333; padding-top: 8px; width: 250px; margin-left: auto; margin-right: auto; }
        </style></head><body>`);
        w.document.write(printRef.current.innerHTML);
        w.document.write("</body></html>");
        w.document.close();
        w.print();
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Pill className="h-6 w-6 text-primary" /> Receituário Digital
        </h1>
        <p className="text-sm text-muted-foreground">Gere receitas com modelo padronizado</p>
      </div>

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
              <div>
                <Label className="text-xs">Profissional</Label>
                <Select value={selectedProfessional} onValueChange={setSelectedProfessional}>
                  <SelectTrigger><SelectValue placeholder="Selecione o prescritor" /></SelectTrigger>
                  <SelectContent>
                    {professionals.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name} — {p.specialty}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Medicamentos</CardTitle>
              <Button size="sm" variant="ghost" onClick={addItem}><Plus className="h-4 w-4 mr-1" /> Adicionar</Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.map((item, i) => (
                <div key={i} className="space-y-2 p-3 rounded-lg border bg-muted/20">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">Medicamento {i + 1}</span>
                    {items.length > 1 && (
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => removeItem(i)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    )}
                  </div>
                  <Input placeholder="Nome do medicamento" value={item.medication_name} onChange={e => updateItem(i, "medication_name", e.target.value)} />
                  <div className="grid grid-cols-3 gap-2">
                    <Input placeholder="Dosagem" value={item.dosage} onChange={e => updateItem(i, "dosage", e.target.value)} />
                    <Input placeholder="Frequência" value={item.frequency} onChange={e => updateItem(i, "frequency", e.target.value)} />
                    <Input placeholder="Duração" value={item.duration} onChange={e => updateItem(i, "duration", e.target.value)} />
                  </div>
                  <Input placeholder="Observações" value={item.notes} onChange={e => updateItem(i, "notes", e.target.value)} />
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button onClick={handleSave} disabled={saving} className="flex-1">
              <FileText className="h-4 w-4 mr-2" /> Salvar Receita
            </Button>
            <Button variant="outline" onClick={handlePrint}>
              <Printer className="h-4 w-4 mr-2" /> Imprimir
            </Button>
          </div>
        </div>

        {/* Preview */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Pré-visualização</CardTitle></CardHeader>
          <CardContent>
            <div ref={printRef} className="p-6 bg-white text-black rounded-lg border min-h-[500px]">
              <h1 style={{ fontSize: 18, textAlign: "center", marginBottom: 4 }}>
                {professional?.clinic_name || "HealthCenter"}
              </h1>
              <div className="subtitle" style={{ textAlign: "center", fontSize: 12, color: "#666", marginBottom: 24 }}>
                {professional ? `${professional.full_name} — CRM ${professional.crm_number || "N/A"} — ${professional.specialty || ""}` : "Profissional não selecionado"}
                <br />{professional?.clinic_address || ""}
              </div>
              <Separator className="my-3" />
              <div className="info" style={{ fontSize: 13, marginBottom: 16 }}>
                <strong>Paciente:</strong> {selectedPatient?.full_name || "—"}<br />
                <strong>Data:</strong> {format(new Date(), "dd/MM/yyyy")}
              </div>
              <Separator className="my-3" />
              {items.filter(i => i.medication_name).map((item, i) => (
                <div key={i} className="med" style={{ border: "1px solid #ddd", padding: 12, marginBottom: 8, borderRadius: 6 }}>
                  <div className="med-name" style={{ fontWeight: "bold", fontSize: 14 }}>{i + 1}. {item.medication_name}</div>
                  <div className="med-detail" style={{ fontSize: 12, color: "#444" }}>
                    {[item.dosage, item.frequency, item.duration].filter(Boolean).join(" — ")}
                    {item.notes && <><br /><em>{item.notes}</em></>}
                  </div>
                </div>
              ))}
              {items.every(i => !i.medication_name) && <p style={{ color: "#999", textAlign: "center", padding: 40 }}>Adicione medicamentos ao lado</p>}
              <div className="signature" style={{ marginTop: 60, textAlign: "center", borderTop: "1px solid #333", paddingTop: 8, width: 250, marginLeft: "auto", marginRight: "auto" }}>
                {professional?.full_name || "Assinatura do Profissional"}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
