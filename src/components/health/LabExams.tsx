import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import GroupedAccordion from "./GroupedAccordion";
import { toast } from "@/hooks/use-toast";
import { Plus, Loader2, TestTubes, Upload, TrendingUp, TrendingDown, ArrowUp, ArrowDown, Minus, Trash2, Clock, ChevronRight, Activity, ChevronDown, Pencil, CalendarDays } from "lucide-react";
import ExamFilters, { FilterConfig } from "./ExamFilters";
import { format } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea, ReferenceLine, Line, ComposedChart, LineChart, Legend } from "recharts";
import { normalizeParameterName, getParameterArea, getAreaOrder, getAreaIcon, detectStratifiedGroups, isImagingDerivedParameter, type ClinicalArea } from "@/lib/labParameterNormalization";

interface LabExam {
  id: string;
  exam_date: string;
  file_url: string | null;
  exam_type: string;
  status: string;
  patient_id: string;
  professional_id: string | null;
  health_professionals?: { full_name: string } | null;
}

interface LabResult {
  id: string;
  exam_id: string;
  parameter_name: string;
  value: number;
  unit: string;
  reference_min: number | null;
  reference_max: number | null;
  status: string;
}

interface Professional { id: string; full_name: string; specialty: string; }
interface Patient { id: string; full_name: string; }
interface AppointmentExamPending {
  id: string;
  appointment_id: string;
  exam_name: string;
  exam_type: string;
  status: string;
  appointments?: { date_time: string; professional_id: string | null; patient_id: string; health_professionals?: { full_name: string } | null } | null;
}

interface AppointmentForLinking {
  id: string;
  date_time: string;
  chief_complaint: string | null;
  status: string;
  health_professionals?: { full_name: string } | null;
}

export default function LabExams() {
  const { user, session } = useAuth();
  const [exams, setExams] = useState<LabExam[]>([]);
  const [results, setResults] = useState<LabResult[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [pendingAppExams, setPendingAppExams] = useState<AppointmentExamPending[]>([]);
  const [appointments, setAppointments] = useState<AppointmentForLinking[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newExam, setNewExam] = useState({ exam_date: new Date().toISOString().slice(0, 10), professional_id: "", patient_id: "", linked_appointment_id: "" });
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [selectedExam, setSelectedExam] = useState<string | null>(null);
  const [tab, setTab] = useState("exams");
  // Edit state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<LabExam | null>(null);
  const [editData, setEditData] = useState({ exam_date: "", professional_id: "", patient_id: "" });
  // Filters
  const [filterValues, setFilterValues] = useState<Record<string, string>>({ year: "all", status: "all", professional: "all" });
  const [filterSearch, setFilterSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    const [exRes, resRes, profRes, patRes, appExRes, apptRes] = await Promise.all([
      supabase.from("lab_exams").select("*, health_professionals(full_name)").eq("user_id", user.id).order("exam_date", { ascending: false }),
      supabase.from("lab_results").select("*").order("created_at"),
      supabase.from("health_professionals").select("id, full_name, specialty").eq("user_id", user.id),
      supabase.from("patients").select("id, full_name").eq("user_id", user.id),
      supabase.from("appointment_exams").select("*, appointments(date_time, professional_id, patient_id, health_professionals(full_name))").eq("user_id", user.id).eq("exam_type", "lab").eq("status", "pending"),
      supabase.from("appointments").select("id, date_time, chief_complaint, status, health_professionals(full_name)").eq("user_id", user.id).order("date_time", { ascending: false }),
    ]);
    setExams((exRes.data as any[]) ?? []);
    setResults((resRes.data as LabResult[]) ?? []);
    setProfessionals((profRes.data as Professional[]) ?? []);
    setPatients((patRes.data as Patient[]) ?? []);
    setPendingAppExams((appExRes.data as any[]) ?? []);
    setAppointments((apptRes.data as any[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleUpload = async () => {
    if (!user || selectedFiles.length === 0 || !newExam.patient_id) return;
    setUploading(true);

    const uploadedPaths: { path: string; name: string }[] = [];
    for (const file of selectedFiles) {
      const ext = file.name.split(".").pop() || "pdf";
      const filePath = `${user.id}/lab-exams/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("health-files").upload(filePath, file);
      if (uploadErr) {
        toast({ title: "Erro no upload", description: `${file.name}: ${uploadErr.message}`, variant: "destructive" });
        setUploading(false);
        return;
      }
      uploadedPaths.push({ path: filePath, name: file.name });
    }

    const signedUrls: string[] = [];
    for (const f of uploadedPaths) {
      const { data: signedData } = await supabase.storage.from("health-files").createSignedUrl(f.path, 3600);
      if (signedData?.signedUrl) signedUrls.push(signedData.signedUrl);
    }
    const ext = uploadedPaths[0].path.split(".").pop() || "pdf";

    const { data: examData, error: insertErr } = await supabase.from("lab_exams").insert({
      user_id: user.id,
      patient_id: newExam.patient_id,
      professional_id: newExam.professional_id || null,
      exam_date: newExam.exam_date,
      file_url: uploadedPaths[0].path,
      file_type: ext,
      exam_type: "blood",
      status: "pending",
    }).select().single();

    setUploading(false);
    if (insertErr || !examData) {
      toast({ title: "Erro ao salvar exame", description: insertErr?.message, variant: "destructive" });
      return;
    }

    if (uploadedPaths.length > 0) {
      await supabase.from("exam_files").insert(
        uploadedPaths.map(f => ({
          user_id: user.id,
          exam_type: "lab",
          lab_exam_id: examData.id,
          file_path: f.path,
          file_name: f.name,
        }))
      );
    }

    if (newExam.linked_appointment_id && newExam.linked_appointment_id !== "none") {
      await supabase.from("appointment_exams").update({
        status: "completed",
        lab_exam_id: examData.id,
      }).eq("id", newExam.linked_appointment_id);
    }

    toast({ title: `Exame enviado com ${uploadedPaths.length} arquivo(s)! Analisando com IA...` });
    setDialogOpen(false);
    setSelectedFiles([]);
    fetchAll();

    setAnalyzing(examData.id);
    try {
      const { data: fnData, error: fnError } = await supabase.functions.invoke("analyze-lab-exam", {
        body: { exam_id: examData.id, file_urls: signedUrls },
      });
      if (fnError) throw fnError;
      toast({ title: `Análise concluída! ${fnData?.results_count || 0} parâmetros extraídos.` });
    } catch (e: any) {
      toast({ title: "Erro na análise", description: e?.message || "Tente novamente", variant: "destructive" });
    }
    setAnalyzing(null);
    fetchAll();
  };

  const handleDeleteExam = async (id: string) => {
    await supabase.from("lab_exams").delete().eq("id", id);
    toast({ title: "Exame removido" });
    fetchAll();
  };

  // ─── Normalize and group parameters ──────────────────────────────────────
  // Build a map: canonicalName → array of results (merging same-meaning params)
  const normalizedMap = new Map<string, LabResult[]>();
  const examIds = new Set(exams.map((e) => e.id));
  for (const r of results) {
    if (!examIds.has(r.exam_id)) continue;
    // Skip imaging-derived measurements (organ volumes, dimensions, etc.)
    if (isImagingDerivedParameter(r.parameter_name)) continue;
    const canonical = normalizeParameterName(r.parameter_name);
    if (!normalizedMap.has(canonical)) normalizedMap.set(canonical, []);
    normalizedMap.get(canonical)!.push(r);
  }
  const canonicalNames = [...normalizedMap.keys()].sort();

  // Detect stratified groups
  const stratifiedGroups = detectStratifiedGroups(canonicalNames);
  const stratifiedMemberSet = new Set(stratifiedGroups.flatMap((g) => g.members));

  // Group by clinical area (exclude stratified members from individual cards)
  const areaMap = new Map<ClinicalArea, string[]>();
  for (const name of canonicalNames) {
    if (stratifiedMemberSet.has(name)) continue;
    const area = getParameterArea(name);
    if (!areaMap.has(area)) areaMap.set(area, []);
    areaMap.get(area)!.push(name);
  }
  // Add stratified groups to their area
  for (const sg of stratifiedGroups) {
    const area = getParameterArea(sg.members[0]);
    // stratified groups are rendered separately, just ensure area exists
    if (!areaMap.has(area)) areaMap.set(area, []);
  }
  const sortedAreas = getAreaOrder().filter((a) => areaMap.has(a));

  const [openParams, setOpenParams] = useState<Record<string, boolean>>({});
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    getAreaOrder().forEach((a) => { init[a] = true; });
    return init;
  });

  const toggleParam = (param: string) => {
    setOpenParams((prev) => ({ ...prev, [param]: !prev[param] }));
  };
  const toggleArea = (area: string) => {
    setOpenAreas((prev) => ({ ...prev, [area]: !prev[area] }));
  };

  const getChartDataForCanonical = (canonicalName: string) => {
    const paramResults = normalizedMap.get(canonicalName) || [];
    const sorted = paramResults.map((r) => {
      const exam = exams.find((e) => e.id === r.exam_id);
      return {
        date: exam ? format(new Date(exam.exam_date), "dd/MM/yy") : "",
        value: r.value,
        refMin: r.reference_min,
        refMax: r.reference_max,
        unit: r.unit,
      };
    }).sort((a, b) => {
      const [dA, mA, yA] = a.date.split("/").map(Number);
      const [dB, mB, yB] = b.date.split("/").map(Number);
      return (yA - yB) || (mA - mB) || (dA - dB);
    });

    // Linear trend
    if (sorted.length >= 2) {
      const n = sorted.length;
      const sumX = sorted.reduce((s, _, i) => s + i, 0);
      const sumY = sorted.reduce((s, d) => s + (d.value ?? 0), 0);
      const sumXY = sorted.reduce((s, d, i) => s + i * (d.value ?? 0), 0);
      const sumX2 = sorted.reduce((s, _, i) => s + i * i, 0);
      const denom = n * sumX2 - sumX * sumX;
      if (denom !== 0) {
        const slope = (n * sumXY - sumX * sumY) / denom;
        const intercept = (sumY - slope * sumX) / n;
        return sorted.map((d, i) => ({ ...d, trend: intercept + slope * i }));
      }
    }
    return sorted.map((d) => ({ ...d, trend: d.value }));
  };

  const getParamSummary = (canonicalName: string) => {
    const data = getChartDataForCanonical(canonicalName);
    if (data.length === 0) return { lastValue: null, unit: "", trend: "stable" as const, count: 0, status: "normal" };
    const last = data[data.length - 1];
    const trend = data.length >= 2
      ? (data[data.length - 1].value ?? 0) > (data[data.length - 2].value ?? 0) ? "up" as const : (data[data.length - 1].value ?? 0) < (data[data.length - 2].value ?? 0) ? "down" as const : "stable" as const
      : "stable" as const;
    const paramResults = normalizedMap.get(canonicalName) || [];
    const latestResult = paramResults.find((r) => r.value === last.value);
    return { lastValue: last.value, unit: last.unit || "", trend, count: data.length, status: latestResult?.status || "normal" };
  };

  const statusIcon = (s: string) => {
    if (s === "alto") return <ArrowUp className="h-3 w-3 text-red-500" />;
    if (s === "baixo") return <ArrowDown className="h-3 w-3 text-blue-500" />;
    return <Minus className="h-3 w-3 text-green-500" />;
  };

  const statusBg = (s: string) => {
    if (s === "alto") return "bg-red-50 dark:bg-red-950/20";
    if (s === "baixo") return "bg-blue-50 dark:bg-blue-950/20";
    return "";
  };

  // Filter logic
  const availableYears = [...new Set(exams.map(e => new Date(e.exam_date).getFullYear()))].sort((a, b) => b - a);
  const availableProfessionals = [...new Set(exams.map(e => e.health_professionals?.full_name).filter(Boolean))].sort() as string[];

  const labFilterConfigs: FilterConfig[] = [
    { key: "year", label: "Ano", allLabel: "Todos os anos", options: availableYears.map(y => ({ value: y.toString(), label: y.toString() })) },
    { key: "status", label: "Status", allLabel: "Todos os status", options: [{ value: "analyzed", label: "Analisado" }, { value: "pending", label: "Pendente" }] },
    { key: "professional", label: "Profissional", allLabel: "Todos profissionais", options: availableProfessionals.map(p => ({ value: p, label: p })) },
  ];

  const filteredExams = exams.filter(ex => {
    if (filterValues.year !== "all" && new Date(ex.exam_date).getFullYear().toString() !== filterValues.year) return false;
    if (filterValues.status !== "all" && ex.status !== filterValues.status) return false;
    if (filterValues.professional !== "all" && ex.health_professionals?.full_name !== filterValues.professional) return false;
    if (filterSearch.trim()) {
      const s = filterSearch.toLowerCase();
      return ex.health_professionals?.full_name?.toLowerCase().includes(s) || ex.exam_date.includes(s);
    }
    return true;
  });

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  const examResults = selectedExam ? results.filter((r) => r.exam_id === selectedExam) : [];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Exames de Sangue</h1>
          <p className="text-muted-foreground text-sm">Upload e análise automática via IA</p>
        </div>
        <Button onClick={() => { setNewExam({ exam_date: new Date().toISOString().slice(0, 10), professional_id: "", patient_id: patients[0]?.id || "", linked_appointment_id: "" }); setDialogOpen(true); }} disabled={patients.length === 0}>
          <Plus className="h-4 w-4 mr-2" /> Novo Exame
        </Button>
      </div>

      {patients.length === 0 && (
        <Card><CardContent className="py-8 text-center text-muted-foreground">Cadastre um paciente primeiro.</CardContent></Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="exams">Exames</TabsTrigger>
          <TabsTrigger value="charts">Gráficos Temporais</TabsTrigger>
        </TabsList>

        <TabsContent value="exams">
          {exams.length > 0 && (
            <ExamFilters
              filters={labFilterConfigs}
              values={filterValues}
              onValueChange={(k, v) => setFilterValues(prev => ({ ...prev, [k]: v }))}
              searchValue={filterSearch}
              onSearchChange={setFilterSearch}
              totalCount={exams.length}
              filteredCount={filteredExams.length}
              itemLabel="exame"
            />
          )}
          {/* Pending appointment exams */}
          {pendingAppExams.length > 0 && (
            <div className="mb-4">
              <GroupedAccordion
                items={pendingAppExams}
                groupBy={() => "Exames Pendentes (Solicitados em Consulta)"}
                groupLabel={(key, items) => `${key} (${items.length})`}
                defaultOpen={true}
                renderItem={(ae) => {
                  const appt = ae.appointments as any;
                  return (
                    <div className="p-4 hover:bg-muted/30 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Clock className="h-4 w-4 text-amber-500" />
                          <span className="font-semibold text-foreground">{ae.exam_name}</span>
                          <span className="text-[10px] uppercase px-2 py-0.5 rounded font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                            Pendente
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          {appt?.health_professionals && <span>Dr(a). {appt.health_professionals.full_name}</span>}
                          {appt?.date_time && <span>· {format(new Date(appt.date_time), "dd/MM/yyyy")}</span>}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Clique em "Novo Exame" e vincule este exame solicitado ao resultado.
                      </p>
                    </div>
                  );
                }}
              />
            </div>
          )}

          {exams.length === 0 && pendingAppExams.length === 0 ? (
            <Card><CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <TestTubes className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">Nenhum exame enviado</p>
            </CardContent></Card>
          ) : filteredExams.length > 0 && (
            <GroupedAccordion
              items={filteredExams}
              groupBy={(ex) => new Date(ex.exam_date).getFullYear().toString()}
              groupLabel={(key, items) => `${key} (${items.length} exame${items.length > 1 ? "s" : ""})`}
              renderItem={(ex) => {
                const exResults = results.filter((r) => r.exam_id === ex.id);
                const isAnalyzing = analyzing === ex.id;
                return (
                  <div
                    className={`p-4 cursor-pointer hover:bg-muted/30 transition-colors ${selectedExam === ex.id ? "bg-primary/5" : ""}`}
                    onClick={() => setSelectedExam(selectedExam === ex.id ? null : ex.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{format(new Date(ex.exam_date), "dd/MM/yyyy")}</span>
                          <span className={`text-[10px] uppercase px-2 py-0.5 rounded font-bold ${ex.status === "analyzed" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300" : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300"}`}>
                            {ex.status === "analyzed" ? "Analisado" : isAnalyzing ? "Analisando..." : "Pendente"}
                          </span>
                          {exResults.length > 0 && <span className="text-xs text-muted-foreground">{exResults.length} parâmetros</span>}
                        </div>
                        {ex.health_professionals && <span className="text-sm text-muted-foreground">Dr(a). {ex.health_professionals.full_name}</span>}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setEditingExam(ex); setEditData({ exam_date: ex.exam_date, professional_id: ex.professional_id || "", patient_id: ex.patient_id }); setEditDialogOpen(true); }}>
                          <Pencil className="h-4 w-4 text-muted-foreground" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDeleteExam(ex.id); }}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    {selectedExam === ex.id && exResults.length > 0 && (
                      <div className="mt-4 border-t pt-4">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Parâmetro</TableHead>
                              <TableHead className="text-right">Valor</TableHead>
                              <TableHead>Unidade</TableHead>
                              <TableHead>Referência</TableHead>
                              <TableHead>Status</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {exResults.map((r) => (
                              <TableRow key={r.id} className={statusBg(r.status)}>
                                <TableCell className="font-medium">{r.parameter_name}</TableCell>
                                <TableCell className="text-right font-mono">{r.value}</TableCell>
                                <TableCell className="text-muted-foreground">{r.unit}</TableCell>
                                <TableCell className="text-muted-foreground text-sm">
                                  {r.reference_min != null && r.reference_max != null ? `${r.reference_min} – ${r.reference_max}` : "—"}
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1">
                                    {statusIcon(r.status)}
                                    <span className="text-xs capitalize">{r.status}</span>
                                  </div>
                                </TableCell>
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

        <TabsContent value="charts">
          {canonicalNames.length === 0 ? (
            <Card><CardContent className="py-16 text-center text-muted-foreground">
              <TrendingUp className="h-10 w-10 mb-3 opacity-40 mx-auto" />
              <p>Envie exames analisados para ver gráficos de acompanhamento temporal.</p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-4">
              {sortedAreas.map((area) => {
                const areaParams = areaMap.get(area) || [];
                const areaStratified = stratifiedGroups.filter((sg) => getParameterArea(sg.members[0]) === area);
                if (areaParams.length === 0 && areaStratified.length === 0) return null;
                const isAreaOpen = openAreas[area] !== false;

                return (
                  <Collapsible key={area} open={isAreaOpen} onOpenChange={() => toggleArea(area)}>
                    <Card>
                      <CollapsibleTrigger asChild>
                        <button className="w-full text-left px-4 py-3 flex items-center justify-between hover:bg-muted/30 transition-colors">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{getAreaIcon(area)}</span>
                            <span className="font-bold text-foreground">{area}</span>
                            <span className="text-xs text-muted-foreground">
                              ({areaParams.length + areaStratified.length} {areaParams.length + areaStratified.length === 1 ? "item" : "itens"})
                            </span>
                          </div>
                          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isAreaOpen ? "rotate-180" : ""}`} />
                        </button>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="px-4 pb-4 grid gap-2">
                          {/* Stratified groups */}
                          {areaStratified.map((sg) => {
                            const isOpen = !!openParams[`sg:${sg.name}`];
                            const COLORS = ["hsl(var(--primary))", "hsl(var(--accent-foreground))", "#f59e0b", "#ef4444", "#8b5cf6", "#10b981"];
                            // Build multi-line chart data
                            const allDates = new Set<string>();
                            const memberData: Record<string, Record<string, number>> = {};
                            for (const member of sg.members) {
                              const data = getChartDataForCanonical(member);
                              memberData[member] = {};
                              for (const d of data) {
                                allDates.add(d.date);
                                memberData[member][d.date] = d.value;
                              }
                            }
                            const chartData = [...allDates].sort((a, b) => {
                              const [dA, mA, yA] = a.split("/").map(Number);
                              const [dB, mB, yB] = b.split("/").map(Number);
                              return (yA - yB) || (mA - mB) || (dA - dB);
                            }).map((date) => {
                              const point: Record<string, any> = { date };
                              for (const member of sg.members) {
                                point[member] = memberData[member][date] ?? null;
                              }
                              return point;
                            });

                            return (
                              <Collapsible key={sg.name} open={isOpen} onOpenChange={() => toggleParam(`sg:${sg.name}`)}>
                                <Card className="overflow-hidden border-dashed">
                                  <CollapsibleTrigger asChild>
                                    <button className="w-full text-left px-4 py-3 flex items-center justify-between hover:bg-muted/30 transition-colors">
                                      <div className="flex items-center gap-3">
                                        <Activity className="h-4 w-4 text-primary opacity-60" />
                                        <span className="font-semibold text-sm text-foreground">{sg.name}</span>
                                        <span className="text-[10px] uppercase px-2 py-0.5 rounded font-bold bg-primary/10 text-primary">Estratificado</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs text-muted-foreground">{sg.members.length} parâmetros</span>
                                        <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`} />
                                      </div>
                                    </button>
                                  </CollapsibleTrigger>
                                  <CollapsibleContent>
                                    <CardContent className="pt-0 pb-4">
                                      {(() => {
                                        // Collect reference ranges from all members
                                        const refLines: { y: number; label: string; color: string }[] = [];
                                        for (const member of sg.members) {
                                          const mData = getChartDataForCanonical(member);
                                          const rMin = mData.find(d => d.refMin != null)?.refMin;
                                          const rMax = mData.find(d => d.refMax != null)?.refMax;
                                          if (rMax != null && !refLines.find(r => r.y === rMax)) {
                                            refLines.push({ y: rMax, label: `Máx ${member}: ${rMax}`, color: "hsl(var(--destructive))" });
                                          }
                                          if (rMin != null && !refLines.find(r => r.y === rMin)) {
                                            refLines.push({ y: rMin, label: `Mín ${member}: ${rMin}`, color: "hsl(var(--primary))" });
                                          }
                                        }
                                        return (
                                          <ResponsiveContainer width="100%" height={220}>
                                            <LineChart data={chartData}>
                                              <CartesianGrid strokeDasharray="3 3" className="opacity-20" vertical={false} />
                                              <XAxis dataKey="date" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                              <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={40} />
                                              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }} />
                                              <Legend wrapperStyle={{ fontSize: 11 }} />
                                              {refLines.map((rl, i) => (
                                                <ReferenceLine key={i} y={rl.y} stroke={rl.color} strokeDasharray="4 4" strokeWidth={1.5} label={{ value: rl.label, position: i % 2 === 0 ? "insideTopLeft" : "insideBottomLeft", fontSize: 8, fill: "hsl(var(--muted-foreground))" }} />
                                              ))}
                                              {sg.members.map((member, i) => (
                                                <Line key={member} dataKey={member} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 3 }} connectNulls />
                                              ))}
                                            </LineChart>
                                          </ResponsiveContainer>
                                        );
                                      })()}
                                    </CardContent>
                                  </CollapsibleContent>
                                </Card>
                              </Collapsible>
                            );
                          })}

                          {/* Individual parameter cards */}
                          {areaParams.map((param) => {
                            const summary = getParamSummary(param);
                            if (summary.count === 0) return null;
                            const isOpen = !!openParams[param];

                            return (
                              <Collapsible key={param} open={isOpen} onOpenChange={() => toggleParam(param)}>
                                <Card className="overflow-hidden">
                                  <CollapsibleTrigger asChild>
                                    <button className="w-full text-left px-4 py-3 flex items-center justify-between hover:bg-muted/30 transition-colors group">
                                      <div className="flex items-center gap-3">
                                        <Activity className="h-4 w-4 text-primary opacity-60" />
                                        <div>
                                          <span className="font-semibold text-sm text-foreground">{param}</span>
                                          {summary.unit && <span className="text-xs text-muted-foreground ml-1">({summary.unit})</span>}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3">
                                        {summary.lastValue != null && (
                                          <div className="flex items-center gap-2">
                                            <span className={`font-mono text-sm font-bold ${summary.status === "alto" ? "text-destructive" : summary.status === "baixo" ? "text-primary" : "text-foreground"}`}>
                                              {summary.lastValue}
                                            </span>
                                            {summary.count >= 2 && (
                                              <span className={`flex items-center gap-0.5 text-xs ${summary.trend === "up" ? "text-destructive" : summary.trend === "down" ? "text-primary" : "text-muted-foreground"}`}>
                                                {summary.trend === "up" ? <TrendingUp className="h-3 w-3" /> : summary.trend === "down" ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                                              </span>
                                            )}
                                          </div>
                                        )}
                                        <span className="text-xs text-muted-foreground">{summary.count} registro{summary.count > 1 ? "s" : ""}</span>
                                        <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`} />
                                      </div>
                                    </button>
                                  </CollapsibleTrigger>
                                  <CollapsibleContent>
                                    <CardContent className="pt-0 pb-4">
                                      {(() => {
                                        const chartData = getChartDataForCanonical(param);
                                        const refMin = chartData.find(d => d.refMin != null)?.refMin;
                                        const refMax = chartData.find(d => d.refMax != null)?.refMax;
                                        return (
                                          <ResponsiveContainer width="100%" height={180}>
                                            <ComposedChart data={chartData} barSize={28} barGap={8}>
                                              <CartesianGrid strokeDasharray="3 3" className="opacity-20" vertical={false} />
                                              <XAxis dataKey="date" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                              <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={40} />
                                              <Tooltip
                                                contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                                                cursor={{ fill: "hsl(var(--muted))", opacity: 0.3 }}
                                                formatter={(value: number, name: string) => [value?.toFixed?.(1) ?? value, name === "trend" ? "Tendência" : name === "refMinLine" ? "Ref. Mín." : name === "refMaxLine" ? "Ref. Máx." : "Valor"]}
                                              />
                                              {refMin != null && refMax != null && (
                                                <ReferenceArea y1={refMin} y2={refMax} fill="hsl(var(--primary))" fillOpacity={0.06} />
                                              )}
                                              {refMin != null && (
                                                <ReferenceLine y={refMin} stroke="hsl(var(--primary))" strokeDasharray="4 4" strokeWidth={1.5} label={{ value: `Mín: ${refMin}`, position: "insideBottomLeft", fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                                              )}
                                              {refMax != null && (
                                                <ReferenceLine y={refMax} stroke="hsl(var(--destructive))" strokeDasharray="4 4" strokeWidth={1.5} label={{ value: `Máx: ${refMax}`, position: "insideTopLeft", fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                                              )}
                                              <Bar dataKey="value" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} maxBarSize={36} />
                                              <Line dataKey="trend" stroke="hsl(var(--accent-foreground))" strokeWidth={2} strokeDasharray="6 3" dot={false} />
                                            </ComposedChart>
                                          </ResponsiveContainer>
                                        );
                                      })()}
                                    </CardContent>
                                  </CollapsibleContent>
                                </Card>
                              </Collapsible>
                            );
                          })}
                        </div>
                      </CollapsibleContent>
                    </Card>
                  </Collapsible>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Upload Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Exame de Sangue</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>Paciente *</Label>
              <Select value={newExam.patient_id} onValueChange={(v) => setNewExam((e) => ({ ...e, patient_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{[...patients].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")).map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Profissional Solicitante</Label>
              <Select value={newExam.professional_id} onValueChange={(v) => setNewExam((e) => ({ ...e, professional_id: v, linked_appointment_id: "" }))}>
                <SelectTrigger><SelectValue placeholder="Selecione (opcional)" /></SelectTrigger>
                <SelectContent>{[...professionals].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")).map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {newExam.professional_id && (() => {
              const profAppointments = appointments.filter(a => {
                const prof = a.health_professionals as any;
                return prof && professionals.find(p => p.id === newExam.professional_id)?.full_name === prof.full_name;
              });
              return profAppointments.length > 0 ? (
                <div>
                  <Label className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> Vincular a consulta</Label>
                  <Select value={newExam.linked_appointment_id} onValueChange={(v) => setNewExam((e) => ({ ...e, linked_appointment_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Nenhuma (opcional)" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Nenhuma</SelectItem>
                      {profAppointments.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {format(new Date(a.date_time), "dd/MM/yyyy")} {a.chief_complaint ? `— ${a.chief_complaint}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null;
            })()}
            <div>
              <Label>Data do Exame</Label>
              <Input type="date" value={newExam.exam_date} onChange={(e) => setNewExam((ex) => ({ ...ex, exam_date: e.target.value }))} />
            </div>
            <div>
              <Label>Arquivos (PDF ou Imagem) *</Label>
              <Input type="file" accept=".pdf,.jpg,.jpeg,.png" multiple onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))} />
              {selectedFiles.length > 1 && (
                <p className="text-xs text-muted-foreground mt-1">{selectedFiles.length} arquivos selecionados</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleUpload} disabled={uploading || selectedFiles.length === 0}>
              {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Enviar e Analisar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Exame de Sangue</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>Paciente *</Label>
              <Select value={editData.patient_id} onValueChange={(v) => setEditData((e) => ({ ...e, patient_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{[...patients].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")).map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Profissional Solicitante</Label>
              <Select value={editData.professional_id} onValueChange={(v) => setEditData((e) => ({ ...e, professional_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecione (opcional)" /></SelectTrigger>
                <SelectContent>{[...professionals].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")).map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Data do Exame</Label>
              <Input type="date" value={editData.exam_date} onChange={(e) => setEditData((ex) => ({ ...ex, exam_date: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancelar</Button>
            <Button onClick={async () => {
              if (!editingExam) return;
              setSaving(true);
              const { error } = await supabase.from("lab_exams").update({
                exam_date: editData.exam_date,
                professional_id: editData.professional_id || null,
                patient_id: editData.patient_id,
              }).eq("id", editingExam.id);
              setSaving(false);
              if (error) { toast({ title: "Erro ao atualizar", description: error.message, variant: "destructive" }); return; }
              toast({ title: "Exame atualizado!" });
              setEditDialogOpen(false);
              setEditingExam(null);
              fetchAll();
            }} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Pencil className="h-4 w-4 mr-2" />}
              Salvar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
