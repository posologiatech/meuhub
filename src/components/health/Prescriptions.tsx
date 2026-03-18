import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GroupedAccordion from "./GroupedAccordion";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { Plus, Loader2, Pill, Upload, Trash2, Stethoscope } from "lucide-react";
import ExamFilters, { FilterConfig } from "./ExamFilters";
import { format } from "date-fns";

interface Prescription {
  id: string;
  prescription_date: string;
  file_url: string | null;
  professional_id: string | null;
  health_professionals?: { full_name: string; specialty: string } | null;
}

interface PrescriptionItem {
  id: string;
  prescription_id: string;
  medication_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  notes: string;
}

interface Professional { id: string; full_name: string; specialty: string; }
interface Patient { id: string; full_name: string; }

export default function Prescriptions() {
  const { user } = useAuth();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [items, setItems] = useState<PrescriptionItem[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [newPrescription, setNewPrescription] = useState({ prescription_date: new Date().toISOString().slice(0, 10), professional_id: "", patient_id: "" });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tab, setTab] = useState("list");
  const [filterProfessional, setFilterProfessional] = useState<string>("all");
  // Filters for list tab
  const [filterValues, setFilterValues] = useState<Record<string, string>>({ year: "all", professional: "all", specialty: "all" });
  const [filterSearch, setFilterSearch] = useState("");

  const fetchAll = useCallback(async () => {
    if (!user) return;
    const [presRes, itemRes, profRes, patRes] = await Promise.all([
      supabase.from("prescriptions").select("*, health_professionals(full_name, specialty)").eq("user_id", user.id).order("prescription_date", { ascending: false }),
      supabase.from("prescription_items").select("*").order("created_at"),
      supabase.from("health_professionals").select("id, full_name, specialty").eq("user_id", user.id),
      supabase.from("patients").select("id, full_name").eq("user_id", user.id),
    ]);
    setPrescriptions((presRes.data as any[]) ?? []);
    setItems((itemRes.data as PrescriptionItem[]) ?? []);
    setProfessionals((profRes.data as Professional[]) ?? []);
    setPatients((patRes.data as Patient[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleUpload = async () => {
    if (!user || !selectedFile || !newPrescription.patient_id) return;
    setUploading(true);

    const ext = selectedFile.name.split(".").pop() || "pdf";
    const filePath = `${user.id}/prescriptions/${Date.now()}.${ext}`;

    const { error: uploadErr } = await supabase.storage.from("health-files").upload(filePath, selectedFile);
    if (uploadErr) {
      toast({ title: "Erro no upload", description: uploadErr.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { data: signedData } = await supabase.storage.from("health-files").createSignedUrl(filePath, 3600);
    const fileUrl = signedData?.signedUrl || "";

    const { data: presData, error: insertErr } = await supabase.from("prescriptions").insert({
      user_id: user.id,
      patient_id: newPrescription.patient_id,
      professional_id: newPrescription.professional_id || null,
      prescription_date: newPrescription.prescription_date,
      file_url: filePath,
    }).select().single();

    setUploading(false);
    if (insertErr || !presData) {
      toast({ title: "Erro ao salvar", description: insertErr?.message, variant: "destructive" });
      return;
    }

    toast({ title: "Prescrição enviada! Extraindo medicamentos..." });
    setDialogOpen(false);
    setSelectedFile(null);
    fetchAll();

    try {
      const { data: fnData } = await supabase.functions.invoke("analyze-prescription", {
        body: { prescription_id: presData.id, file_url: fileUrl },
      });
      toast({ title: `${fnData?.medications_count || 0} medicamentos extraídos!` });
    } catch (e: any) {
      toast({ title: "Erro na extração", description: e?.message, variant: "destructive" });
    }
    fetchAll();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("prescriptions").delete().eq("id", id);
    toast({ title: "Prescrição removida" });
    fetchAll();
  };

  // Medications grouped by professional
  const getMedsByProfessional = () => {
    const map = new Map<string, { professional: Professional | null; medications: (PrescriptionItem & { date: string })[] }>();

    prescriptions.forEach((p) => {
      const profId = p.professional_id || "unknown";
      const profItems = items.filter((i) => i.prescription_id === p.id);
      if (!map.has(profId)) {
        const prof = professionals.find((pr) => pr.id === profId) || null;
        map.set(profId, { professional: prof, medications: [] });
      }
      profItems.forEach((item) => {
        map.get(profId)!.medications.push({ ...item, date: p.prescription_date });
      });
    });

    return [...map.entries()].filter(([key]) => filterProfessional === "all" || key === filterProfessional);
  };

  // Filter logic for list tab
  const availableYears = [...new Set(prescriptions.map(p => new Date(p.prescription_date).getFullYear()))].sort((a, b) => b - a);
  const availableProfessionals = [...new Set(prescriptions.map(p => p.health_professionals?.full_name).filter(Boolean))].sort() as string[];
  const availableSpecialties = [...new Set(prescriptions.map(p => p.health_professionals?.specialty).filter(Boolean))].sort() as string[];

  const presFilterConfigs: FilterConfig[] = [
    { key: "year", label: "Ano", allLabel: "Todos os anos", options: availableYears.map(y => ({ value: y.toString(), label: y.toString() })) },
    { key: "specialty", label: "Especialidade", allLabel: "Todas especialidades", options: availableSpecialties.map(s => ({ value: s, label: s })) },
    { key: "professional", label: "Profissional", allLabel: "Todos profissionais", options: availableProfessionals.map(p => ({ value: p, label: p })) },
  ];

  const filteredPrescriptions = prescriptions.filter(p => {
    if (filterValues.year !== "all" && new Date(p.prescription_date).getFullYear().toString() !== filterValues.year) return false;
    if (filterValues.professional !== "all" && p.health_professionals?.full_name !== filterValues.professional) return false;
    if (filterValues.specialty !== "all" && p.health_professionals?.specialty !== filterValues.specialty) return false;
    if (filterSearch.trim()) {
      const s = filterSearch.toLowerCase();
      const matchProf = p.health_professionals?.full_name?.toLowerCase().includes(s);
      const matchMeds = items.filter(i => i.prescription_id === p.id).some(i => i.medication_name.toLowerCase().includes(s));
      if (!matchProf && !matchMeds) return false;
    }
    return true;
  });

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Prescrições</h1>
          <p className="text-muted-foreground text-sm">Upload e extração automática de medicamentos</p>
        </div>
        <Button onClick={() => { setNewPrescription({ prescription_date: new Date().toISOString().slice(0, 10), professional_id: "", patient_id: patients[0]?.id || "" }); setDialogOpen(true); }} disabled={patients.length === 0}>
          <Plus className="h-4 w-4 mr-2" /> Nova Prescrição
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="list">Prescrições</TabsTrigger>
          <TabsTrigger value="by-professional">Por Profissional</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          {prescriptions.length > 0 && (
            <ExamFilters
              filters={presFilterConfigs}
              values={filterValues}
              onValueChange={(k, v) => setFilterValues(prev => ({ ...prev, [k]: v }))}
              searchValue={filterSearch}
              onSearchChange={setFilterSearch}
              totalCount={prescriptions.length}
              filteredCount={filteredPrescriptions.length}
              itemLabel="prescrição"
            />
          )}
          {filteredPrescriptions.length === 0 ? (
            <Card><CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Pill className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">Nenhuma prescrição enviada</p>
            </CardContent></Card>
          ) : (
            <GroupedAccordion
              items={filteredPrescriptions}
              groupBy={(p) => new Date(p.prescription_date).getFullYear().toString()}
              groupLabel={(key, items) => `${key} (${items.length} prescrição${items.length > 1 ? "ões" : ""})`}
              renderItem={(p) => {
                const presItems = items.filter((i) => i.prescription_id === p.id);
                const isExpanded = expandedId === p.id;

                return (
                  <div className="p-4 cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => setExpandedId(isExpanded ? null : p.id)}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-foreground">{format(new Date(p.prescription_date), "dd/MM/yyyy")}</span>
                        {presItems.length > 0 && <span className="text-xs text-muted-foreground">{presItems.length} medicamento(s)</span>}
                        {p.health_professionals && <span className="text-sm text-muted-foreground">— Dr(a). {p.health_professionals.full_name}</span>}
                      </div>
                      <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>

                    {isExpanded && presItems.length > 0 && (
                      <div className="mt-4 border-t pt-4">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Medicamento</TableHead>
                              <TableHead>Dosagem</TableHead>
                              <TableHead>Frequência</TableHead>
                              <TableHead>Duração</TableHead>
                              <TableHead>Obs.</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {presItems.map((item) => (
                              <TableRow key={item.id}>
                                <TableCell className="font-medium">{item.medication_name}</TableCell>
                                <TableCell>{item.dosage || "—"}</TableCell>
                                <TableCell>{item.frequency || "—"}</TableCell>
                                <TableCell>{item.duration || "—"}</TableCell>
                                <TableCell className="text-muted-foreground">{item.notes || "—"}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                );
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="by-professional">
          <div className="mb-4">
            <Label>Filtrar por Profissional</Label>
            <Select value={filterProfessional} onValueChange={setFilterProfessional}>
              <SelectTrigger className="w-64"><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {professionals.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name} — {p.specialty}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {getMedsByProfessional().length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Nenhum medicamento encontrado.</CardContent></Card>
          ) : (
            <div className="space-y-6">
              {getMedsByProfessional().map(([profId, { professional, medications }]) => (
                <Card key={profId}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Stethoscope className="h-4 w-4 text-primary" />
                      <h3 className="font-semibold text-foreground">
                        {professional ? `Dr(a). ${professional.full_name} — ${professional.specialty}` : "Profissional não especificado"}
                      </h3>
                      <span className="text-xs text-muted-foreground">({medications.length} medicamentos)</span>
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Medicamento</TableHead>
                          <TableHead>Dosagem</TableHead>
                          <TableHead>Frequência</TableHead>
                          <TableHead>Duração</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {medications.map((m, i) => (
                          <TableRow key={`${m.id}-${i}`}>
                            <TableCell className="text-muted-foreground">{format(new Date(m.date), "dd/MM/yyyy")}</TableCell>
                            <TableCell className="font-medium">{m.medication_name}</TableCell>
                            <TableCell>{m.dosage || "—"}</TableCell>
                            <TableCell>{m.frequency || "—"}</TableCell>
                            <TableCell>{m.duration || "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nova Prescrição</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>Paciente *</Label>
              <Select value={newPrescription.patient_id} onValueChange={(v) => setNewPrescription((e) => ({ ...e, patient_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Profissional Prescritor</Label>
              <Select value={newPrescription.professional_id} onValueChange={(v) => setNewPrescription((e) => ({ ...e, professional_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                <SelectContent>{professionals.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Data da Prescrição</Label>
              <Input type="date" value={newPrescription.prescription_date} onChange={(e) => setNewPrescription((ex) => ({ ...ex, prescription_date: e.target.value }))} />
            </div>
            <div>
              <Label>Arquivo (PDF ou Imagem) *</Label>
              <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleUpload} disabled={uploading || !selectedFile}>
              {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Enviar e Analisar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
