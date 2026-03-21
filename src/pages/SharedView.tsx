import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Heart, TestTubes, ScanLine, Pill, CalendarDays, ShieldAlert, User, Clock } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface SharedData {
  patient: {
    full_name: string;
    gender?: string;
    birth_date?: string;
    blood_type?: string;
    chronic_conditions?: string;
    allergies?: string;
  };
  scope: string[];
  expires_at: string;
  label: string;
  lab_results?: any[];
  imaging_exams?: any[];
  prescriptions?: any[];
  appointments?: any[];
  health_score?: {
    overall_score: number;
    cardiovascular?: number;
    metabolic?: number;
    renal?: number;
    hepatic?: number;
    hematologic?: number;
    hormonal?: number;
    immunologic?: number;
    nutritional?: number;
    details?: any;
    calculated_at: string;
  };
}

function getScoreColor(score: number) {
  if (score >= 90) return "text-emerald-500";
  if (score >= 75) return "text-primary";
  if (score >= 60) return "text-yellow-500";
  if (score >= 40) return "text-orange-500";
  return "text-destructive";
}

export default function SharedView() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<SharedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/shared-patient-data?token=${token}`;
        const res = await fetch(url, {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Erro ao carregar dados");
        } else {
          setData(json);
        }
      } catch (e: any) {
        setError(e?.message || "Erro de conexão");
      }
      setLoading(false);
    };
    if (token) fetchData();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="text-sm text-muted-foreground">Carregando dados compartilhados...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-6 text-center space-y-3">
            <ShieldAlert className="h-12 w-12 text-destructive mx-auto" />
            <h2 className="text-lg font-semibold text-foreground">Acesso Negado</h2>
            <p className="text-sm text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!data) return null;

  const { patient } = data;

  // Group abnormal lab results
  const abnormalLabs = (data.lab_results || []).filter((r: any) => r.status !== "normal");
  const normalLabs = (data.lab_results || []).filter((r: any) => r.status === "normal");

  return (
    <div className="min-h-screen bg-background">
      {/* Header banner */}
      <div className="bg-primary/5 border-b border-primary/20 py-4 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Heart className="h-6 w-6 text-primary" />
              <div>
                <h1 className="text-lg font-bold text-foreground">HealthCenter</h1>
                <p className="text-xs text-muted-foreground">Dados compartilhados do paciente</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              Expira: {format(new Date(data.expires_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4 space-y-4">
        {/* Patient info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              Identificação do Paciente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div><span className="text-muted-foreground text-xs">Nome:</span><p className="font-medium">{patient.full_name}</p></div>
              {patient.gender && <div><span className="text-muted-foreground text-xs">Gênero:</span><p className="font-medium">{patient.gender}</p></div>}
              {patient.birth_date && <div><span className="text-muted-foreground text-xs">Nascimento:</span><p className="font-medium">{format(new Date(patient.birth_date), "dd/MM/yyyy")}</p></div>}
              {patient.blood_type && <div><span className="text-muted-foreground text-xs">Tipo Sanguíneo:</span><p className="font-medium">{patient.blood_type}</p></div>}
              {patient.chronic_conditions && <div className="col-span-2"><span className="text-muted-foreground text-xs">Condições Crônicas:</span><p className="font-medium">{patient.chronic_conditions}</p></div>}
              {patient.allergies && <div className="col-span-2"><span className="text-muted-foreground text-xs">Alergias:</span><p className="font-medium text-destructive">{patient.allergies}</p></div>}
            </div>
          </CardContent>
        </Card>

        {/* Health Score */}
        {data.health_score && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Heart className="h-4 w-4 text-primary" />
                Health Score
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <span className={cn("text-5xl font-bold", getScoreColor(data.health_score.overall_score))}>
                    {data.health_score.overall_score}
                  </span>
                  <p className="text-xs text-muted-foreground">/100</p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
                  {[
                    { key: "cardiovascular", label: "Cardio" },
                    { key: "metabolic", label: "Metabólico" },
                    { key: "renal", label: "Renal" },
                    { key: "hepatic", label: "Hepático" },
                    { key: "hematologic", label: "Hemato" },
                    { key: "hormonal", label: "Hormonal" },
                    { key: "immunologic", label: "Imuno" },
                    { key: "nutritional", label: "Nutricional" },
                  ].filter(c => (data.health_score as any)?.[c.key] != null).map(c => (
                    <div key={c.key} className="text-center p-2 rounded bg-muted/50">
                      <span className={cn("text-lg font-bold", getScoreColor((data.health_score as any)[c.key]))}>
                        {(data.health_score as any)[c.key]}
                      </span>
                      <p className="text-[10px] text-muted-foreground">{c.label}</p>
                    </div>
                  ))}
                </div>
              </div>
              {data.health_score.details?.overall_justification && (
                <p className="text-xs text-muted-foreground mt-3">{data.health_score.details.overall_justification}</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Abnormal lab results */}
        {abnormalLabs.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <TestTubes className="h-4 w-4 text-destructive" />
                Parâmetros Laboratoriais Alterados ({abnormalLabs.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1.5">
                {abnormalLabs.map((r: any, i: number) => (
                  <div key={i} className="flex items-center justify-between py-1.5 px-3 rounded bg-destructive/5 border border-destructive/10">
                    <span className="text-xs font-medium">{r.parameter_name}</span>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-medium">{r.value} {r.unit}</span>
                      <span className="text-muted-foreground">(ref: {r.reference_min ?? '?'}-{r.reference_max ?? '?'})</span>
                      <Badge variant="destructive" className="text-[9px]">{r.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Normal lab results */}
        {normalLabs.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <TestTubes className="h-4 w-4 text-primary" />
                Parâmetros Normais ({normalLabs.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {normalLabs.map((r: any, i: number) => (
                  <div key={i} className="flex items-center justify-between py-1 px-3 rounded bg-muted/50 text-xs">
                    <span className="font-medium">{r.parameter_name}</span>
                    <span className="font-mono text-muted-foreground">{r.value} {r.unit}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Imaging exams */}
        {data.imaging_exams && data.imaging_exams.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <ScanLine className="h-4 w-4 text-primary" />
                Exames de Imagem ({data.imaging_exams.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.imaging_exams.map((exam: any, i: number) => (
                <div key={i} className="border rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <Badge variant="outline" className="text-xs">{exam.modality}</Badge>
                    <span className="text-xs text-muted-foreground">{format(new Date(exam.exam_date), "dd/MM/yyyy")}</span>
                  </div>
                  {exam.body_region && <p className="text-xs text-muted-foreground">Região: {exam.body_region}</p>}
                  {exam.report_text && <p className="text-xs mt-2 whitespace-pre-wrap">{exam.report_text}</p>}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Prescriptions */}
        {data.prescriptions && data.prescriptions.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Pill className="h-4 w-4 text-primary" />
                Medicamentos em Uso ({data.prescriptions.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {data.prescriptions.map((p: any, i: number) => (
                  <div key={i} className="flex items-center justify-between py-1.5 px-3 rounded bg-muted/50">
                    <span className="text-xs font-medium">{p.medication_name}</span>
                    <span className="text-xs text-muted-foreground">{[p.dosage, p.frequency].filter(Boolean).join(" — ")}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Appointments */}
        {data.appointments && data.appointments.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" />
                Consultas ({data.appointments.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {data.appointments.map((a: any, i: number) => (
                  <div key={i} className="flex items-center justify-between py-1.5 px-3 rounded bg-muted/50">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium">{format(new Date(a.date_time), "dd/MM/yyyy", { locale: ptBR })}</span>
                      {a.health_professionals?.full_name && (
                        <span className="text-xs text-muted-foreground">Dr(a). {a.health_professionals.full_name}</span>
                      )}
                    </div>
                    {a.chief_complaint && <span className="text-xs text-muted-foreground truncate max-w-[200px]">{a.chief_complaint}</span>}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="text-center py-6 text-xs text-muted-foreground">
          <p>Relatório gerado pelo HealthCenter • Dados compartilhados de forma segura</p>
          <p className="mt-1">Este link expira em {format(new Date(data.expires_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p>
        </div>
      </div>
    </div>
  );
}
