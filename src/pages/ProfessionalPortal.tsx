import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import {
  Stethoscope, User, TestTubes, ScanLine, Pill, CalendarDays, Heart,
  Loader2, FileText, Save, ArrowLeft, LogOut, Clock, AlertTriangle, CheckCircle2
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface PatientAccess {
  id: string;
  patient_id: string;
  scope: string[];
  patients?: {
    full_name: string;
    gender?: string;
    birth_date?: string;
    blood_type?: string;
    chronic_conditions?: string;
    allergies?: string;
    avatar_url?: string;
  };
}

function getScoreColor(score: number) {
  if (score >= 90) return "text-emerald-500";
  if (score >= 75) return "text-primary";
  if (score >= 60) return "text-yellow-500";
  if (score >= 40) return "text-orange-500";
  return "text-destructive";
}

export default function ProfessionalPortal() {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const [accessList, setAccessList] = useState<PatientAccess[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientAccess | null>(null);
  const [loading, setLoading] = useState(true);

  // Patient data
  const [labResults, setLabResults] = useState<any[]>([]);
  const [imagingExams, setImagingExams] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [healthScore, setHealthScore] = useState<any>(null);
  const [notes, setNotes] = useState("");
  const [noteId, setNoteId] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate("/login", { replace: true });
  }, [authLoading, user, navigate]);

  const fetchAccess = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("professional_patient_access" as any)
      .select("id, patient_id, scope, patients(full_name, gender, birth_date, blood_type, chronic_conditions, allergies, avatar_url)")
      .eq("professional_user_id", user.id)
      .eq("is_active", true);
    setAccessList((data as any[] as PatientAccess[]) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchAccess(); }, [fetchAccess]);

  const loadPatientData = useCallback(async (patientId: string) => {
    if (!user) return;
    setLoadingData(true);

    const [labRes, imgRes, prescRes, apptRes, scoreRes, noteRes] = await Promise.all([
      supabase.from("lab_results").select("*, lab_exams!inner(exam_date, patient_id, status)").order("created_at", { ascending: false }).limit(200),
      supabase.from("imaging_exams").select("*").eq("patient_id", patientId).order("exam_date", { ascending: false }).limit(20),
      supabase.from("prescriptions").select("*, prescription_items(*)").eq("patient_id", patientId).order("prescription_date", { ascending: false }).limit(10),
      supabase.from("appointments").select("*, health_professionals(full_name)").eq("patient_id", patientId).order("date_time", { ascending: false }).limit(20),
      supabase.from("health_scores").select("*").eq("patient_id", patientId).order("calculated_at", { ascending: false }).limit(1),
      supabase.from("professional_notes" as any).select("*").eq("professional_user_id", user.id).eq("patient_id", patientId).order("created_at", { ascending: false }).limit(1),
    ]);

    const filteredLab = (labRes.data || []).filter((r: any) => r.lab_exams?.patient_id === patientId && r.lab_exams?.status === "analyzed");
    setLabResults(filteredLab);
    setImagingExams(imgRes.data || []);
    setPrescriptions(prescRes.data || []);
    setAppointments(apptRes.data || []);
    setHealthScore(scoreRes.data?.[0] || null);

    const noteData = (noteRes.data as any[])?.[0];
    setNotes(noteData?.content || "");
    setNoteId(noteData?.id || null);

    setLoadingData(false);
  }, [user]);

  const selectPatient = (access: PatientAccess) => {
    setSelectedPatient(access);
    loadPatientData(access.patient_id);
  };

  const saveNote = async () => {
    if (!user || !selectedPatient) return;
    setSavingNote(true);
    if (noteId) {
      await supabase.from("professional_notes" as any).update({ content: notes, updated_at: new Date().toISOString() } as any).eq("id", noteId);
    } else {
      const { data } = await supabase.from("professional_notes" as any).insert({
        professional_user_id: user.id,
        patient_id: selectedPatient.patient_id,
        content: notes,
      } as any).select().single();
      if (data) setNoteId((data as any).id);
    }
    toast({ title: "Anotação salva" });
    setSavingNote(false);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Latest values per parameter
  const latestByParam = new Map<string, any>();
  for (const r of labResults) {
    if (!latestByParam.has(r.parameter_name)) latestByParam.set(r.parameter_name, r);
  }
  const abnormalParams = [...latestByParam.values()].filter(r => r.status !== "normal");

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-primary/5 border-b border-primary/20 py-4 px-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Stethoscope className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-lg font-bold text-foreground">Portal do Profissional</h1>
              <p className="text-xs text-muted-foreground">Visualize dados de pacientes autorizados</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
              <ArrowLeft className="h-4 w-4 mr-1.5" />Voltar
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4 mr-1.5" />Sair
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4 sm:p-6">
        {accessList.length === 0 ? (
          <Card className="mt-8">
            <CardContent className="py-12 text-center">
              <User className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <h2 className="text-lg font-semibold mb-2">Nenhum paciente autorizado</h2>
              <p className="text-sm text-muted-foreground">Aguarde que um paciente conceda acesso aos seus dados.</p>
            </CardContent>
          </Card>
        ) : !selectedPatient ? (
          <div>
            <h2 className="text-lg font-semibold mb-4">Pacientes Autorizados ({accessList.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {accessList.map(access => (
                <Card key={access.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => selectPatient(access)}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{access.patients?.full_name || "Paciente"}</p>
                        <p className="text-xs text-muted-foreground">
                          {access.patients?.gender} {access.patients?.birth_date ? `• ${format(new Date(access.patients.birth_date), "dd/MM/yyyy")}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-1 flex-wrap">
                      {access.scope.includes("all") ? (
                        <Badge variant="outline" className="text-[9px]">Acesso completo</Badge>
                      ) : (
                        access.scope.map(s => (
                          <Badge key={s} variant="outline" className="text-[9px]">{s}</Badge>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <Button variant="ghost" size="sm" className="mb-4" onClick={() => setSelectedPatient(null)}>
              <ArrowLeft className="h-4 w-4 mr-1.5" />Voltar aos pacientes
            </Button>

            {/* Patient header */}
            <Card className="mb-6">
              <CardContent className="p-5">
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="h-7 w-7 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-xl font-bold">{selectedPatient.patients?.full_name}</h2>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                      {selectedPatient.patients?.gender && <span>{selectedPatient.patients.gender}</span>}
                      {selectedPatient.patients?.birth_date && <span>{format(new Date(selectedPatient.patients.birth_date), "dd/MM/yyyy")}</span>}
                      {selectedPatient.patients?.blood_type && <Badge variant="outline">{selectedPatient.patients.blood_type}</Badge>}
                    </div>
                    {selectedPatient.patients?.chronic_conditions && (
                      <p className="text-xs text-muted-foreground mt-1">Condições: {selectedPatient.patients.chronic_conditions}</p>
                    )}
                    {selectedPatient.patients?.allergies && (
                      <p className="text-xs text-destructive mt-0.5">Alergias: {selectedPatient.patients.allergies}</p>
                    )}
                  </div>
                  {healthScore && (
                    <div className="text-center">
                      <span className={cn("text-4xl font-bold", getScoreColor(healthScore.overall_score))}>
                        {healthScore.overall_score}
                      </span>
                      <p className="text-xs text-muted-foreground">Health Score</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {loadingData ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <Tabs defaultValue="lab" className="space-y-4">
                <TabsList className="grid grid-cols-5 w-full">
                  <TabsTrigger value="lab"><TestTubes className="h-4 w-4 mr-1.5" />Exames</TabsTrigger>
                  <TabsTrigger value="imaging"><ScanLine className="h-4 w-4 mr-1.5" />Imagem</TabsTrigger>
                  <TabsTrigger value="prescriptions"><Pill className="h-4 w-4 mr-1.5" />Prescrições</TabsTrigger>
                  <TabsTrigger value="appointments"><CalendarDays className="h-4 w-4 mr-1.5" />Consultas</TabsTrigger>
                  <TabsTrigger value="notes"><FileText className="h-4 w-4 mr-1.5" />Anotações</TabsTrigger>
                </TabsList>

                <TabsContent value="lab" className="space-y-4">
                  {/* Abnormal first */}
                  {abnormalParams.length > 0 && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-destructive" />
                          Parâmetros Alterados ({abnormalParams.length})
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-1.5">
                        {abnormalParams.map((r, i) => (
                          <div key={i} className="flex items-center justify-between py-1.5 px-3 rounded bg-destructive/5 border border-destructive/10">
                            <span className="text-xs font-medium">{r.parameter_name}</span>
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-medium">{r.value} {r.unit}</span>
                              <span className="text-muted-foreground">(ref: {r.reference_min ?? "?"}-{r.reference_max ?? "?"})</span>
                              <Badge variant="destructive" className="text-[9px]">{r.status}</Badge>
                            </div>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  )}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                        Todos os Parâmetros ({latestByParam.size})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {[...latestByParam.values()].map((r, i) => (
                          <div key={i} className={cn(
                            "flex items-center justify-between py-1 px-3 rounded text-xs",
                            r.status !== "normal" ? "bg-destructive/5" : "bg-muted/50"
                          )}>
                            <span className="font-medium">{r.parameter_name}</span>
                            <span className="font-mono text-muted-foreground">{r.value} {r.unit}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="imaging" className="space-y-3">
                  {imagingExams.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Nenhum exame de imagem</p>
                  ) : imagingExams.map((exam, i) => (
                    <Card key={i}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <Badge variant="outline">{exam.modality}</Badge>
                          <span className="text-xs text-muted-foreground">{format(new Date(exam.exam_date), "dd/MM/yyyy")}</span>
                        </div>
                        {exam.body_region && <p className="text-xs text-muted-foreground">Região: {exam.body_region}</p>}
                        {exam.report_text && <p className="text-xs mt-2 whitespace-pre-wrap">{exam.report_text}</p>}
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                <TabsContent value="prescriptions" className="space-y-3">
                  {prescriptions.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Nenhuma prescrição</p>
                  ) : prescriptions.map((presc, i) => (
                    <Card key={i}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium">Prescrição de {format(new Date(presc.prescription_date), "dd/MM/yyyy")}</span>
                        </div>
                        <div className="space-y-1.5">
                          {(presc.prescription_items || []).map((item: any, j: number) => (
                            <div key={j} className="flex items-center justify-between py-1 px-3 rounded bg-muted/50 text-xs">
                              <span className="font-medium">{item.medication_name}</span>
                              <span className="text-muted-foreground">{[item.dosage, item.frequency].filter(Boolean).join(" — ")}</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                <TabsContent value="appointments" className="space-y-2">
                  {appointments.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Nenhuma consulta</p>
                  ) : appointments.map((a, i) => (
                    <div key={i} className="flex items-center justify-between py-2 px-3 rounded bg-muted/50">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{format(new Date(a.date_time), "dd/MM/yyyy", { locale: ptBR })}</span>
                        {a.health_professionals?.full_name && (
                          <span className="text-sm text-muted-foreground">Dr(a). {a.health_professionals.full_name}</span>
                        )}
                      </div>
                      <Badge variant="outline" className="text-[10px]">
                        {a.status === "scheduled" ? "Agendada" : a.status === "completed" ? "Realizada" : "Cancelada"}
                      </Badge>
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="notes">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary" />
                        Anotações Privadas
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-xs text-muted-foreground">Suas anotações são privadas e visíveis apenas para você.</p>
                      <Textarea
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        placeholder="Escreva suas observações sobre o paciente..."
                        rows={8}
                      />
                      <Button onClick={saveNote} disabled={savingNote}>
                        {savingNote ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                        Salvar Anotação
                      </Button>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
