import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import GroupedAccordion from "./GroupedAccordion";
import { toast } from "@/hooks/use-toast";
import { Plus, Loader2, ScanLine, Upload, Trash2, Pencil, Paperclip, FileImage, FileText, Clock, Image as ImageIcon, CalendarDays } from "lucide-react";
import ExamFilters, { FilterConfig } from "./ExamFilters";
import { format } from "date-fns";

interface ImagingExam {
  id: string;
  exam_date: string;
  modality: string;
  body_region: string;
  file_url: string | null;
  report_text: string;
  ai_findings: any;
  professional_id: string | null;
  patient_id: string;
  health_professionals?: { full_name: string } | null;
}

interface ExamFile {
  id: string;
  imaging_exam_id: string | null;
  file_path: string;
  file_name: string;
  exam_type: string;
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

const KNOWN_MODALITIES = [
  "RX", "US", "RM", "TC", "Mamografia", "Densitometria", "PET-CT", "Cintilografia", "Angiografia",
  "Ecocardiograma", "Teste Ergométrico", "MAPA", "Holter", "Eletrocardiograma", "Cateterismo",
  "Campimetria", "Fundoscopia", "OCT", "Refração", "Topografia Corneana", "Tonometria", "Paquimetria", "Biometria Ocular",
  "Espirometria", "Eletroneuromiografia", "Eletroencefalograma", "Polissonografia",
  "Endoscopia", "Colonoscopia", "Audiometria", "Impedanciometria", "Nasofibroscopia",
  "Urodinâmica", "Histeroscopia", "Colposcopia",
];
const modalityLabels: Record<string, string> = {
  RX: "Raio-X", US: "Ultrassom", RM: "Ressonância", TC: "Tomografia",
  Mamografia: "Mamografia", Densitometria: "Densitometria", "PET-CT": "PET-CT",
  Cintilografia: "Cintilografia", Angiografia: "Angiografia",
  Ecocardiograma: "Ecocardiograma", "Teste Ergométrico": "Teste Ergométrico",
  MAPA: "MAPA", Holter: "Holter", Eletrocardiograma: "ECG", Cateterismo: "Cateterismo",
  Campimetria: "Campimetria", Fundoscopia: "Fundoscopia", OCT: "OCT", "Refração": "Refração",
  "Topografia Corneana": "Topografia Corneana", Tonometria: "Tonometria", Paquimetria: "Paquimetria",
  "Biometria Ocular": "Biometria Ocular",
  Espirometria: "Espirometria", Eletroneuromiografia: "ENMG", Eletroencefalograma: "EEG",
  Polissonografia: "Polissonografia",
  Endoscopia: "Endoscopia", Colonoscopia: "Colonoscopia",
  Audiometria: "Audiometria", Impedanciometria: "Impedanciometria", Nasofibroscopia: "Nasofibroscopia",
  "Urodinâmica": "Urodinâmica", Histeroscopia: "Histeroscopia", Colposcopia: "Colposcopia",
};

interface AppointmentForLinking {
  id: string;
  date_time: string;
  chief_complaint: string | null;
  status: string;
  health_professionals?: { full_name: string } | null;
}

export default function ImagingExams() {
  const { user } = useAuth();
  const [exams, setExams] = useState<ImagingExam[]>([]);
  const [examFiles, setExamFiles] = useState<ExamFile[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [pendingAppExams, setPendingAppExams] = useState<AppointmentExamPending[]>([]);
  const [appointments, setAppointments] = useState<AppointmentForLinking[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [formData, setFormData] = useState({ exam_date: new Date().toISOString().slice(0, 10), professional_id: "", patient_id: "", modality: "RX", custom_modality: "", linked_appointment_id: "" });
  const [editingExam, setEditingExam] = useState<ImagingExam | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Attach files state
  const [attachDialogOpen, setAttachDialogOpen] = useState(false);
  const [attachExamId, setAttachExamId] = useState<string | null>(null);
  const [attachFiles, setAttachFiles] = useState<File[]>([]);
  const [attachUploading, setAttachUploading] = useState(false);
  // Filters
  const [filterValues, setFilterValues] = useState<Record<string, string>>({ year: "all", modality: "all", professional: "all" });
  const [filterSearch, setFilterSearch] = useState("");
  // Image viewer
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    const [exRes, profRes, patRes, appExRes, filesRes, apptRes] = await Promise.all([
      supabase.from("imaging_exams").select("*, health_professionals(full_name)").eq("user_id", user.id).order("exam_date", { ascending: false }),
      supabase.from("health_professionals").select("id, full_name, specialty").eq("user_id", user.id),
      supabase.from("patients").select("id, full_name").eq("user_id", user.id),
      supabase.from("appointment_exams").select("*, appointments(date_time, professional_id, patient_id, health_professionals(full_name))").eq("user_id", user.id).eq("exam_type", "imaging").eq("status", "pending"),
      supabase.from("exam_files").select("*").eq("user_id", user.id).eq("exam_type", "imaging"),
      supabase.from("appointments").select("id, date_time, chief_complaint, status, health_professionals(full_name)").eq("user_id", user.id).order("date_time", { ascending: false }),
    ]);
    setExams((exRes.data as any[]) ?? []);
    setProfessionals((profRes.data as Professional[]) ?? []);
    setPatients((patRes.data as Patient[]) ?? []);
    setPendingAppExams((appExRes.data as any[]) ?? []);
    setExamFiles((filesRes.data as ExamFile[]) ?? []);
    setAppointments((apptRes.data as any[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const getFilesForExam = (examId: string) => examFiles.filter(f => f.imaging_exam_id === examId);

  const getSignedUrl = async (filePath: string): Promise<string | null> => {
    const { data } = await supabase.storage.from("health-files").createSignedUrl(filePath, 3600);
    return data?.signedUrl || null;
  };

  const handleViewFile = async (filePath: string) => {
    const url = await getSignedUrl(filePath);
    if (url) {
      const ext = filePath.split(".").pop()?.toLowerCase();
      if (ext === "pdf") {
        window.open(url, "_blank");
      } else {
        setViewerUrl(url);
      }
    }
  };

  const handleUpload = async () => {
    if (!user || selectedFiles.length === 0 || !formData.patient_id) return;
    setUploading(true);

    const uploadedPaths: { path: string; name: string }[] = [];
    for (const file of selectedFiles) {
      const ext = file.name.split(".").pop() || "pdf";
      const filePath = `${user.id}/imaging/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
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

    const actualModality = formData.modality === "Outro" && formData.custom_modality.trim() ? formData.custom_modality.trim() : formData.modality;

    const { data: examData, error: insertErr } = await supabase.from("imaging_exams").insert({
      user_id: user.id,
      patient_id: formData.patient_id,
      professional_id: formData.professional_id || null,
      exam_date: formData.exam_date,
      modality: actualModality,
      file_url: uploadedPaths[0].path,
    }).select().single();

    setUploading(false);
    if (insertErr || !examData) {
      toast({ title: "Erro ao salvar", description: insertErr?.message, variant: "destructive" });
      return;
    }

    if (uploadedPaths.length > 0) {
      await supabase.from("exam_files").insert(
        uploadedPaths.map(f => ({
          user_id: user.id,
          exam_type: "imaging",
          imaging_exam_id: examData.id,
          file_path: f.path,
          file_name: f.name,
        }))
      );
    }

    if (formData.linked_appointment_id && formData.linked_appointment_id !== "none") {
      await supabase.from("appointment_exams").update({
        status: "completed",
        imaging_exam_id: examData.id,
      }).eq("id", formData.linked_appointment_id);
    }

    toast({ title: `Exame enviado com ${uploadedPaths.length} arquivo(s)! Analisando laudo com IA...` });
    setDialogOpen(false);
    setSelectedFiles([]);
    fetchAll();

    try {
      await supabase.functions.invoke("analyze-imaging-exam", {
        body: { exam_id: examData.id, file_urls: signedUrls },
      });
      toast({ title: "Laudo analisado com sucesso!" });
    } catch (e: any) {
      toast({ title: "Erro na análise", description: e?.message, variant: "destructive" });
    }
    fetchAll();
  };

  // Attach additional files to an existing imaging exam
  const handleAttachFiles = async () => {
    if (!user || !attachExamId || attachFiles.length === 0) return;
    setAttachUploading(true);

    const uploadedPaths: { path: string; name: string }[] = [];
    for (const file of attachFiles) {
      const ext = file.name.split(".").pop() || "png";
      const filePath = `${user.id}/imaging/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("health-files").upload(filePath, file);
      if (uploadErr) {
        toast({ title: "Erro no upload", description: `${file.name}: ${uploadErr.message}`, variant: "destructive" });
        setAttachUploading(false);
        return;
      }
      uploadedPaths.push({ path: filePath, name: file.name });
    }

    await supabase.from("exam_files").insert(
      uploadedPaths.map(f => ({
        user_id: user.id,
        exam_type: "imaging",
        imaging_exam_id: attachExamId,
        file_path: f.path,
        file_name: f.name,
      }))
    );

    setAttachUploading(false);
    setAttachDialogOpen(false);
    setAttachFiles([]);
    setAttachExamId(null);
    toast({ title: `${uploadedPaths.length} arquivo(s) anexado(s)!` });
    fetchAll();
  };

  const openEditDialog = (ex: ImagingExam) => {
    const isKnown = KNOWN_MODALITIES.includes(ex.modality);
    setEditingExam(ex);
    setFormData({
      exam_date: ex.exam_date,
      professional_id: ex.professional_id || "",
      patient_id: ex.patient_id,
      modality: isKnown ? ex.modality : "Outro",
      custom_modality: isKnown ? "" : ex.modality,
      linked_appointment_id: "",
    });
    setEditDialogOpen(true);
  };

  const handleUpdate = async () => {
    if (!editingExam) return;
    setSaving(true);

    const actualModality = formData.modality === "Outro" && formData.custom_modality.trim() ? formData.custom_modality.trim() : formData.modality;

    const { error } = await supabase.from("imaging_exams").update({
      exam_date: formData.exam_date,
      modality: actualModality,
      professional_id: formData.professional_id || null,
      patient_id: formData.patient_id,
    }).eq("id", editingExam.id);

    setSaving(false);
    if (error) {
      toast({ title: "Erro ao atualizar", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: "Exame atualizado!" });
    setEditDialogOpen(false);
    setEditingExam(null);
    fetchAll();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("imaging_exams").delete().eq("id", id);
    toast({ title: "Exame removido" });
    fetchAll();
  };

  const handleDeleteFile = async (fileId: string) => {
    await supabase.from("exam_files").delete().eq("id", fileId);
    toast({ title: "Arquivo removido" });
    fetchAll();
  };

  const severityColors: Record<string, string> = {
    normal: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    leve: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    moderado: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
    grave: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  };

  // Filter logic
  const availableYears = [...new Set(exams.map(e => new Date(e.exam_date).getFullYear()))].sort((a, b) => b - a);
  const availableModalities = [...new Set(exams.map(e => e.modality))].sort();
  const availableProfessionals = [...new Set(exams.map(e => e.health_professionals?.full_name).filter(Boolean))].sort() as string[];

  const imgFilterConfigs: FilterConfig[] = [
    { key: "year", label: "Ano", allLabel: "Todos os anos", options: availableYears.map(y => ({ value: y.toString(), label: y.toString() })) },
    { key: "modality", label: "Modalidade", allLabel: "Todas modalidades", options: availableModalities.map(m => ({ value: m, label: modalityLabels[m] || m })) },
    { key: "professional", label: "Profissional", allLabel: "Todos profissionais", options: availableProfessionals.map(p => ({ value: p, label: p })) },
  ];

  const filteredExams = exams.filter(ex => {
    if (filterValues.year !== "all" && new Date(ex.exam_date).getFullYear().toString() !== filterValues.year) return false;
    if (filterValues.modality !== "all" && ex.modality !== filterValues.modality) return false;
    if (filterValues.professional !== "all" && ex.health_professionals?.full_name !== filterValues.professional) return false;
    if (filterSearch.trim()) {
      const s = filterSearch.toLowerCase();
      return ex.health_professionals?.full_name?.toLowerCase().includes(s) || ex.body_region?.toLowerCase().includes(s) || ex.modality?.toLowerCase().includes(s);
    }
    return true;
  });

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  const isImageFile = (name: string) => /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(name);

  const renderFormFields = (isEdit: boolean) => (
    <div className="grid gap-4 py-2">
      <div>
        <Label>Paciente *</Label>
        <Select value={formData.patient_id} onValueChange={(v) => setFormData((e) => ({ ...e, patient_id: v }))}>
          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
          <SelectContent>{[...patients].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")).map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Modalidade</Label>
          <Select value={formData.modality} onValueChange={(v) => setFormData((e) => ({ ...e, modality: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-60">
              <SelectItem value="Angiografia">Angiografia</SelectItem>
              <SelectItem value="Audiometria">Audiometria</SelectItem>
              <SelectItem value="Campimetria">Campimetria</SelectItem>
              <SelectItem value="Cateterismo">Cateterismo</SelectItem>
              <SelectItem value="Cintilografia">Cintilografia</SelectItem>
              <SelectItem value="Colonoscopia">Colonoscopia</SelectItem>
              <SelectItem value="Colposcopia">Colposcopia</SelectItem>
              <SelectItem value="Densitometria">Densitometria Óssea</SelectItem>
              <SelectItem value="Ecocardiograma">Ecocardiograma</SelectItem>
              <SelectItem value="Eletrocardiograma">ECG</SelectItem>
              <SelectItem value="Eletroencefalograma">EEG</SelectItem>
              <SelectItem value="Eletroneuromiografia">ENMG</SelectItem>
              <SelectItem value="Endoscopia">Endoscopia</SelectItem>
              <SelectItem value="Espirometria">Espirometria</SelectItem>
              <SelectItem value="Fundoscopia">Fundoscopia</SelectItem>
              <SelectItem value="Histeroscopia">Histeroscopia</SelectItem>
              <SelectItem value="Holter">Holter</SelectItem>
              <SelectItem value="Impedanciometria">Impedanciometria</SelectItem>
              <SelectItem value="Mamografia">Mamografia</SelectItem>
              <SelectItem value="MAPA">MAPA</SelectItem>
              <SelectItem value="Nasofibroscopia">Nasofibroscopia</SelectItem>
              <SelectItem value="OCT">OCT</SelectItem>
              <SelectItem value="Paquimetria">Paquimetria</SelectItem>
              <SelectItem value="PET-CT">PET-CT</SelectItem>
              <SelectItem value="Polissonografia">Polissonografia</SelectItem>
              <SelectItem value="RX">Raio-X</SelectItem>
              <SelectItem value="Refração">Refração</SelectItem>
              <SelectItem value="RM">Ressonância Magnética</SelectItem>
              <SelectItem value="TC">Tomografia</SelectItem>
              <SelectItem value="Teste Ergométrico">Teste Ergométrico</SelectItem>
              <SelectItem value="Tonometria">Tonometria</SelectItem>
              <SelectItem value="Topografia Corneana">Topografia Corneana</SelectItem>
              <SelectItem value="Urodinâmica">Urodinâmica</SelectItem>
              <SelectItem value="US">Ultrassom</SelectItem>
              <SelectItem value="Outro">Outro</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {formData.modality === "Outro" && (
          <div>
            <Label>Nome do Exame *</Label>
            <Input placeholder="Ex: Densitometria, PET-CT..." value={formData.custom_modality} onChange={(e) => setFormData((ex) => ({ ...ex, custom_modality: e.target.value }))} />
          </div>
        )}
        <div>
          <Label>Data do Exame</Label>
          <Input type="date" value={formData.exam_date} onChange={(e) => setFormData((ex) => ({ ...ex, exam_date: e.target.value }))} />
        </div>
      </div>
      <div>
        <Label>Profissional Solicitante</Label>
        <Select value={formData.professional_id} onValueChange={(v) => setFormData((e) => ({ ...e, professional_id: v, linked_appointment_id: "" }))}>
          <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
          <SelectContent>{[...professionals].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")).map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {!isEdit && formData.professional_id && (() => {
        const profAppointments = appointments.filter(a => {
          const prof = a.health_professionals as any;
          return prof && professionals.find(p => p.id === formData.professional_id)?.full_name === prof.full_name;
        });
        return profAppointments.length > 0 ? (
          <div>
            <Label className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> Vincular a consulta</Label>
            <Select value={formData.linked_appointment_id} onValueChange={(v) => setFormData((e) => ({ ...e, linked_appointment_id: v }))}>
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
      {!isEdit && (
        <div>
          <Label>Arquivos do Laudo (PDF ou Imagem) *</Label>
          <Input type="file" accept=".pdf,.jpg,.jpeg,.png,.dcm" multiple onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))} />
          {selectedFiles.length > 1 && (
            <p className="text-xs text-muted-foreground mt-1">{selectedFiles.length} arquivos selecionados</p>
          )}
        </div>
      )}
    </div>
  );

  // Build combined items: real exams + pending appointment exams
  type DisplayItem = { type: "exam"; data: ImagingExam } | { type: "pending"; data: AppointmentExamPending };
  const displayItems: DisplayItem[] = [
    ...pendingAppExams.map(ae => ({ type: "pending" as const, data: ae })),
    ...exams.map(ex => ({ type: "exam" as const, data: ex })),
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Exames de Imagem</h1>
          <p className="text-muted-foreground text-sm">Exames diagnósticos e procedimentos médicos</p>
        </div>
        <Button onClick={() => { setFormData({ exam_date: new Date().toISOString().slice(0, 10), professional_id: "", patient_id: patients[0]?.id || "", modality: "RX", custom_modality: "", linked_appointment_id: "" }); setSelectedFiles([]); setDialogOpen(true); }} disabled={patients.length === 0}>
          <Plus className="h-4 w-4 mr-2" /> Novo Exame
        </Button>
      </div>

      {exams.length > 0 && (
        <ExamFilters
          filters={imgFilterConfigs}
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
                    Faça upload do resultado na seção acima para vincular a este exame solicitado.
                  </p>
                </div>
              );
            }}
          />
        </div>
      )}

      {exams.length === 0 && pendingAppExams.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <ScanLine className="h-10 w-10 mb-3 opacity-40" />
          <p className="font-medium">Nenhum exame de imagem</p>
        </CardContent></Card>
      ) : filteredExams.length > 0 && (
        <GroupedAccordion
          items={filteredExams}
          groupBy={(ex) => modalityLabels[ex.modality] || ex.modality}
          groupLabel={(key, items) => `${key} (${items.length})`}
          renderItem={(ex) => {
            const findings = Array.isArray(ex.ai_findings) ? ex.ai_findings : [];
            const isExpanded = expandedId === ex.id;
            const isAnalyzed = (findings.length > 0) || (ex.report_text && ex.report_text.trim() !== "");
            const files = getFilesForExam(ex.id);

            return (
              <div className="p-4 cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => setExpandedId(isExpanded ? null : ex.id)}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-foreground">{format(new Date(ex.exam_date), "dd/MM/yyyy")}</span>
                    <span className={`text-[10px] uppercase px-2 py-0.5 rounded font-bold ${isAnalyzed ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300" : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300"}`}>
                      {isAnalyzed ? "Analisado" : "Pendente"}
                    </span>
                    {ex.body_region && <span className="text-sm text-muted-foreground">— {ex.body_region}</span>}
                    {files.length > 0 && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <ImageIcon className="h-3 w-3" /> {files.length}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {ex.health_professionals && <span className="text-sm text-muted-foreground mr-2">Dr(a). {ex.health_professionals.full_name}</span>}
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setAttachExamId(ex.id); setAttachFiles([]); setAttachDialogOpen(true); }} title="Anexar imagens">
                      <Paperclip className="h-4 w-4 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); openEditDialog(ex); }}>
                      <Pencil className="h-4 w-4 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDelete(ex.id); }}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 border-t pt-4">
                    <div className="flex gap-6">
                      {/* Left side: Report + Findings */}
                      <div className="flex-1 space-y-3 min-w-0">
                        {ex.report_text && (
                          <div>
                            <h4 className="text-sm font-semibold text-foreground mb-1">Laudo</h4>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{ex.report_text}</p>
                          </div>
                        )}
                        {findings.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold text-foreground mb-2">Achados</h4>
                            <div className="space-y-1">
                              {findings.map((f: any, i: number) => (
                                <div key={i} className="flex items-center gap-2 text-sm">
                                  <Badge className={severityColors[f.severity] || ""}>{f.severity}</Badge>
                                  <span>{f.finding}</span>
                                  {f.location && <span className="text-muted-foreground">({f.location})</span>}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {!ex.report_text && findings.length === 0 && (
                          <p className="text-sm text-muted-foreground italic">Análise pendente ou sem achados.</p>
                        )}
                      </div>

                      {/* Right side: Attached files/images */}
                      {files.length > 0 && (
                        <div className="w-48 shrink-0 space-y-2">
                          <h4 className="text-sm font-semibold text-foreground flex items-center gap-1">
                            <ImageIcon className="h-3.5 w-3.5" /> Arquivos ({files.length})
                          </h4>
                          <div className="grid gap-2">
                            {files.map((f) => {
                              const isImg = isImageFile(f.file_name);
                              return (
                                <div
                                  key={f.id}
                                  className="group relative rounded-lg border border-border overflow-hidden cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
                                  onClick={(e) => { e.stopPropagation(); handleViewFile(f.file_path); }}
                                >
                                  {isImg ? (
                                    <FileImageThumbnail filePath={f.file_path} />
                                  ) : (
                                    <div className="flex items-center gap-2 p-2 bg-muted/30">
                                      <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
                                      <span className="text-xs text-muted-foreground truncate">{f.file_name}</span>
                                    </div>
                                  )}
                                  <button
                                    className="absolute top-1 right-1 p-0.5 rounded bg-destructive/80 text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={(e) => { e.stopPropagation(); handleDeleteFile(f.id); }}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full text-xs"
                            onClick={(e) => { e.stopPropagation(); setAttachExamId(ex.id); setAttachFiles([]); setAttachDialogOpen(true); }}
                          >
                            <Paperclip className="h-3 w-3 mr-1" /> Anexar mais
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          }}
        />
      )}

      {/* Dialog: Novo Exame */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Exame de Imagem</DialogTitle></DialogHeader>
          {renderFormFields(false)}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleUpload} disabled={uploading || selectedFiles.length === 0}>
              {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Enviar e Analisar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Editar Exame */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Exame de Imagem</DialogTitle></DialogHeader>
          {renderFormFields(true)}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleUpdate} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Pencil className="h-4 w-4 mr-2" />}
              Salvar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Anexar Arquivos */}
      <Dialog open={attachDialogOpen} onOpenChange={setAttachDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Anexar Imagens ao Exame</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <p className="text-sm text-muted-foreground">
              Anexe imagens do exame (fotos, capturas de tela) ou PDFs com as imagens. Eles serão exibidos ao lado do laudo.
            </p>
            <div>
              <Label>Arquivos (Imagem ou PDF)</Label>
              <Input type="file" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.bmp" multiple onChange={(e) => setAttachFiles(Array.from(e.target.files || []))} />
              {attachFiles.length > 1 && (
                <p className="text-xs text-muted-foreground mt-1">{attachFiles.length} arquivos selecionados</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAttachDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleAttachFiles} disabled={attachUploading || attachFiles.length === 0}>
              {attachUploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Paperclip className="h-4 w-4 mr-2" />}
              Anexar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Viewer Dialog */}
      <Dialog open={!!viewerUrl} onOpenChange={() => setViewerUrl(null)}>
        <DialogContent className="max-w-3xl p-2">
          {viewerUrl && (
            <img src={viewerUrl} alt="Imagem do exame" className="w-full h-auto rounded-lg" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Thumbnail component that loads signed URL
function FileImageThumbnail({ filePath }: { filePath: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    supabase.storage.from("health-files").createSignedUrl(filePath, 3600).then(({ data }) => {
      if (data?.signedUrl) setUrl(data.signedUrl);
    });
  }, [filePath]);

  if (!url) return (
    <div className="h-24 bg-muted/30 flex items-center justify-center">
      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
    </div>
  );

  return <img src={url} alt="Imagem" className="h-24 w-full object-cover" />;
}
