import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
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
import { Plus, Loader2, ScanLine, Upload, Trash2, Pencil } from "lucide-react";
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

interface Professional { id: string; full_name: string; specialty: string; }
interface Patient { id: string; full_name: string; }
interface AppointmentExamPending { id: string; appointment_id: string; exam_name: string; exam_type: string; status: string; }

const KNOWN_MODALITIES = ["RX", "US", "RM", "TC"];
const modalityLabels: Record<string, string> = { RX: "Raio-X", US: "Ultrassom", RM: "Ressonância", TC: "Tomografia" };

export default function ImagingExams() {
  const { user } = useAuth();
  const [exams, setExams] = useState<ImagingExam[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [pendingAppExams, setPendingAppExams] = useState<AppointmentExamPending[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [formData, setFormData] = useState({ exam_date: new Date().toISOString().slice(0, 10), professional_id: "", patient_id: "", modality: "RX", custom_modality: "", linked_appointment_exam_id: "" });
  const [editingExam, setEditingExam] = useState<ImagingExam | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    const [exRes, profRes, patRes, appExRes] = await Promise.all([
      supabase.from("imaging_exams").select("*, health_professionals(full_name)").eq("user_id", user.id).order("exam_date", { ascending: false }),
      supabase.from("health_professionals").select("id, full_name, specialty").eq("user_id", user.id),
      supabase.from("patients").select("id, full_name").eq("user_id", user.id),
      supabase.from("appointment_exams").select("*").eq("user_id", user.id).eq("exam_type", "imaging").eq("status", "pending"),
    ]);
    setExams((exRes.data as any[]) ?? []);
    setProfessionals((profRes.data as Professional[]) ?? []);
    setPatients((patRes.data as Patient[]) ?? []);
    setPendingAppExams((appExRes.data as AppointmentExamPending[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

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

    // Generate signed URLs for all files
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

    // Save all files to exam_files table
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

    // Auto-complete linked appointment exam
    if (formData.linked_appointment_exam_id && formData.linked_appointment_exam_id !== "none") {
      await supabase.from("appointment_exams").update({
        status: "completed",
        imaging_exam_id: examData.id,
      }).eq("id", formData.linked_appointment_exam_id);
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

  const openEditDialog = (ex: ImagingExam) => {
    const isKnown = KNOWN_MODALITIES.includes(ex.modality);
    setEditingExam(ex);
    setFormData({
      exam_date: ex.exam_date,
      professional_id: ex.professional_id || "",
      patient_id: ex.patient_id,
      modality: isKnown ? ex.modality : "Outro",
      custom_modality: isKnown ? "" : ex.modality,
      linked_appointment_exam_id: "",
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

  const severityColors: Record<string, string> = {
    normal: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    leve: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    moderado: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
    grave: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  const renderFormFields = (isEdit: boolean) => (
    <div className="grid gap-4 py-2">
      <div>
        <Label>Paciente *</Label>
        <Select value={formData.patient_id} onValueChange={(v) => setFormData((e) => ({ ...e, patient_id: v }))}>
          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
          <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Modalidade</Label>
          <Select value={formData.modality} onValueChange={(v) => setFormData((e) => ({ ...e, modality: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="RX">Raio-X</SelectItem>
              <SelectItem value="US">Ultrassom</SelectItem>
              <SelectItem value="RM">Ressonância Magnética</SelectItem>
              <SelectItem value="TC">Tomografia</SelectItem>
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
        <Select value={formData.professional_id} onValueChange={(v) => setFormData((e) => ({ ...e, professional_id: v }))}>
          <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
          <SelectContent>{professionals.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {!isEdit && (
        <div>
          <Label>Arquivos (PDF ou Imagem) *</Label>
          <Input type="file" accept=".pdf,.jpg,.jpeg,.png,.dcm" multiple onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))} />
          {selectedFiles.length > 1 && (
            <p className="text-xs text-muted-foreground mt-1">{selectedFiles.length} arquivos selecionados</p>
          )}
        </div>
      )}
      {!isEdit && pendingAppExams.length > 0 && (
        <div>
          <Label>Vincular a exame solicitado em consulta</Label>
          <Select value={formData.linked_appointment_exam_id} onValueChange={(v) => setFormData((e) => ({ ...e, linked_appointment_exam_id: v }))}>
            <SelectTrigger><SelectValue placeholder="Nenhum (opcional)" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Nenhum</SelectItem>
              {pendingAppExams.map((ae) => (
                <SelectItem key={ae.id} value={ae.id}>{ae.exam_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Exames de Imagem</h1>
          <p className="text-muted-foreground text-sm">RX, Ultrassom, Ressonância, Tomografia</p>
        </div>
        <Button onClick={() => { setFormData({ exam_date: new Date().toISOString().slice(0, 10), professional_id: "", patient_id: patients[0]?.id || "", modality: "RX", custom_modality: "", linked_appointment_exam_id: "" }); setSelectedFiles([]); setDialogOpen(true); }} disabled={patients.length === 0}>
          <Plus className="h-4 w-4 mr-2" /> Novo Exame
        </Button>
      </div>

      {exams.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <ScanLine className="h-10 w-10 mb-3 opacity-40" />
          <p className="font-medium">Nenhum exame de imagem</p>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {exams.map((ex) => {
            const findings = Array.isArray(ex.ai_findings) ? ex.ai_findings : [];
            const isExpanded = expandedId === ex.id;

            return (
              <Card key={ex.id} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => setExpandedId(isExpanded ? null : ex.id)}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="font-mono">{modalityLabels[ex.modality] || ex.modality}</Badge>
                      <span className="font-semibold text-foreground">{format(new Date(ex.exam_date), "dd/MM/yyyy")}</span>
                      {(() => {
                        const isAnalyzed = (findings.length > 0) || (ex.report_text && ex.report_text.trim() !== "");
                        return (
                          <span className={`text-[10px] uppercase px-2 py-0.5 rounded font-bold ${isAnalyzed ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300" : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300"}`}>
                            {isAnalyzed ? "Analisado" : "Pendente"}
                          </span>
                        );
                      })()}
                      {ex.body_region && <span className="text-sm text-muted-foreground">— {ex.body_region}</span>}
                    </div>
                    <div className="flex items-center gap-1">
                      {ex.health_professionals && <span className="text-sm text-muted-foreground mr-2">Dr(a). {ex.health_professionals.full_name}</span>}
                      <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); openEditDialog(ex); }}>
                        <Pencil className="h-4 w-4 text-muted-foreground" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDelete(ex.id); }}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 border-t pt-4 space-y-3">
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
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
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
    </div>
  );
}
