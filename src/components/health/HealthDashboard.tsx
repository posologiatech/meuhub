import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import {
  User, Stethoscope, CalendarDays, TestTubes, ScanLine, Pill,
  Activity, RefreshCw, Loader2, ArrowUp, ArrowDown, TrendingUp,
  AlertTriangle, CheckCircle2, Lightbulb, Shield, Heart,
  Dumbbell, Apple, FlaskConical, UserCheck, Globe, BookOpen,
  FileText, Link2, Building2, Settings, Share2, Syringe,
} from "lucide-react";
import HealthAvatar, { type BodyRegion } from "./HealthAvatar";
import HealthScore from "./HealthScore";
import ShareDialog from "./ShareDialog";
import HealthAlerts from "./HealthAlerts";
import PatientAccessManager from "./PatientAccessManager";
import { cn } from "@/lib/utils";

interface Recommendation {
  type: "current" | "preventive";
  priority: "high" | "medium" | "low";
  title: string;
  description: string;
  category: "medication" | "lifestyle" | "exam" | "specialist" | "diet" | "exercise";
}

interface HealthSummaryData {
  overall_status: string;
  overall_summary: string;
  regions: BodyRegion[];
  recommendations: Recommendation[];
  stats: {
    total_lab_exams: number;
    total_imaging_exams: number;
    total_prescriptions: number;
    total_appointments: number;
    abnormal_params: number;
    total_params: number;
    active_medications: number;
  };
  abnormal_params: { name: string; value: number; unit: string; status: string }[];
}

const statusConfig: Record<string, { icon: typeof CheckCircle2; label: string; class: string }> = {
  good: { icon: CheckCircle2, label: "Bom", class: "text-primary bg-primary/10 border-primary/20" },
  attention: { icon: AlertTriangle, label: "Atenção", class: "text-yellow-600 dark:text-yellow-400 bg-yellow-500/10 border-yellow-500/20" },
  alert: { icon: AlertTriangle, label: "Alerta", class: "text-destructive bg-destructive/10 border-destructive/20" },
};

const categoryIcons: Record<string, typeof Pill> = {
  medication: Pill,
  lifestyle: Heart,
  exam: FlaskConical,
  specialist: UserCheck,
  diet: Apple,
  exercise: Dumbbell,
};

const priorityColors: Record<string, string> = {
  high: "border-destructive/30 bg-destructive/5",
  medium: "border-yellow-500/30 bg-yellow-500/5",
  low: "border-primary/30 bg-primary/5",
};

// Hub navigation items
const healthDataItems = [
  { to: "/health/patient", icon: User, label: "Meu Perfil", color: "text-blue-500" },
  { to: "/health/professionals", icon: Stethoscope, label: "Profissionais", color: "text-emerald-500" },
  { to: "/health/appointments", icon: CalendarDays, label: "Consultas", color: "text-violet-500" },
  { to: "/health/exams", icon: TestTubes, label: "Exames Lab", color: "text-amber-500" },
  { to: "/health/imaging", icon: ScanLine, label: "Imagem", color: "text-rose-500" },
  { to: "/health/prescriptions", icon: Pill, label: "Prescrições", color: "text-cyan-500" },
];

const monitoringItems = [
  { to: "/health/vitals", icon: Activity, label: "Sinais Vitais", color: "text-red-500" },
];

const sharingItems = [
  { to: "/health/professional", icon: UserCheck, label: "Acesso Profissional", color: "text-indigo-500" },
];

const integrationItems = [
  { to: "/health/integrations/fhir", icon: Globe, label: "HL7 FHIR", color: "text-blue-500" },
  { to: "/health/integrations/openfda", icon: Activity, label: "OpenFDA", color: "text-emerald-500" },
  { to: "/health/integrations/pubmed", icon: BookOpen, label: "PubMed", color: "text-amber-500" },
  { to: "/health/integrations/icd11", icon: FileText, label: "ICD-11", color: "text-violet-500" },
  { to: "/health/integrations/anvisa", icon: Shield, label: "ANVISA", color: "text-rose-500" },
  { to: "/health/integrations/tiss", icon: Building2, label: "TISS/ANS", color: "text-cyan-500" },
];

const adminItems = [
  { to: "/health/admin", icon: Settings, label: "Painel Admin", color: "text-orange-500" },
  { to: "/health/lgpd", icon: Shield, label: "LGPD", color: "text-green-500" },
  { to: "/health/api-docs", icon: Link2, label: "API", color: "text-purple-500" },
];

export default function HealthDashboard() {
  const { user, isAdmin } = useAuth();
  const { patients, selectedPatientId, selectedPatient, loading: patientsLoading } = usePatient();
  const [summary, setSummary] = useState<HealthSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const fetchSummary = useCallback(async (patientId: string) => {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke("health-summary", {
        body: { patient_id: patientId },
      });
      if (error) throw error;
      setSummary(data as HealthSummaryData);
    } catch (e: any) {
      console.error("Health summary error:", e);
    }
    setAnalyzing(false);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (selectedPatientId) {
      setSummary(null);
      fetchSummary(selectedPatientId);
    } else {
      setLoading(false);
    }
  }, [selectedPatientId, fetchSummary]);

  if (loading || patientsLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (patients.length === 0) {
    return (
      <div className="text-center py-20">
        <User className="h-12 w-12 text-muted-foreground/40 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-foreground mb-2">Bem-vindo ao HealthCenter</h2>
        <p className="text-muted-foreground mb-4">Cadastre seus dados para começar.</p>
        <Link to="/health/patient">
          <Button><User className="h-4 w-4 mr-2" />Cadastrar Perfil</Button>
        </Link>
      </div>
    );
  }

  const overallConfig = statusConfig[summary?.overall_status || "good"];
  const OverallIcon = overallConfig.icon;

  const currentRecs = (summary?.recommendations || []).filter(r => r.type === "current");
  const preventiveRecs = (summary?.recommendations || []).filter(r => r.type === "preventive");

  return (
    <div className="space-y-8">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Olá, {selectedPatient?.full_name?.split(" ")[0] || "Paciente"}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Seu painel de saúde integrado</p>
        </div>
        <div className="flex items-center gap-2">
          <ShareDialog />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchSummary(selectedPatientId)}
            disabled={analyzing}
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Status + Health Score row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {summary && (
          <Card className={cn("border", overallConfig.class)}>
            <CardContent className="flex items-start gap-3 p-4">
              <OverallIcon className="h-5 w-5 mt-0.5 shrink-0" />
              <div>
                <h3 className="font-semibold text-sm">Status: {overallConfig.label}</h3>
                <p className="text-xs mt-1 opacity-80">{summary.overall_summary}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick stats */}
        {summary?.stats && (
          <div className="grid grid-cols-4 gap-2">
            <MiniStat icon={TestTubes} value={summary.stats.total_lab_exams} label="Lab" to="/health/exams" />
            <MiniStat icon={ScanLine} value={summary.stats.total_imaging_exams} label="Imagem" to="/health/imaging" />
            <MiniStat icon={Pill} value={summary.stats.active_medications} label="Meds" to="/health/prescriptions" />
            <MiniStat icon={CalendarDays} value={summary.stats.total_appointments} label="Consult." to="/health/appointments" />
          </div>
        )}
      </div>

      {/* Alerts */}
      <HealthAlerts />

      {/* Health Score */}
      <HealthScore />

      {/* ─── MEUS DADOS DE SAÚDE ─── */}
      <Section title="Meus Dados de Saúde">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {healthDataItems.map(item => (
            <HubCard key={item.to} {...item} />
          ))}
        </div>
      </Section>

      {/* ─── MONITORAMENTO ─── */}
      <Section title="Monitoramento">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {monitoringItems.map(item => (
            <HubCard key={item.to} {...item} />
          ))}
          {/* Avatar de saúde inline */}
          <Card className="col-span-1 sm:col-span-2">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground mb-2">Avatar de Saúde</p>
              {analyzing ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <HealthAvatar regions={summary?.regions || []} />
              )}
            </CardContent>
          </Card>
        </div>
      </Section>

      {/* ─── COMPARTILHAMENTO ─── */}
      <Section title="Compartilhamento">
        <div className="grid grid-cols-2 gap-3">
          {sharingItems.map(item => (
            <HubCard key={item.to} {...item} />
          ))}
          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <PatientAccessManager />
            </CardContent>
          </Card>
        </div>
      </Section>

      {/* Abnormal params */}
      {summary?.abnormal_params && summary.abnormal_params.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-destructive" />
              Parâmetros Alterados
            </p>
            <div className="grid gap-1.5">
              {summary.abnormal_params.map((p, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 px-3 rounded-md bg-muted/50">
                  <span className="text-sm font-medium text-foreground">{p.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm">{p.value} {p.unit}</span>
                    {p.status === "alto" ? <ArrowUp className="h-3.5 w-3.5 text-destructive" /> : <ArrowDown className="h-3.5 w-3.5 text-blue-500" />}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {(currentRecs.length > 0 || preventiveRecs.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {currentRecs.length > 0 && (
            <Card>
              <CardContent className="p-4 space-y-2">
                <p className="text-sm font-semibold flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-yellow-500" /> Soluções Atuais
                </p>
                {currentRecs.map((rec, i) => {
                  const Icon = categoryIcons[rec.category] || Lightbulb;
                  return (
                    <div key={i} className={cn("p-3 rounded-lg border", priorityColors[rec.priority])}>
                      <div className="flex items-start gap-2">
                        <Icon className="h-4 w-4 mt-0.5 shrink-0 text-foreground/70" />
                        <div>
                          <span className="text-sm font-semibold text-foreground">{rec.title}</span>
                          <Badge variant="outline" className="text-[9px] px-1.5 ml-2">
                            {rec.priority === "high" ? "Alta" : rec.priority === "medium" ? "Média" : "Baixa"}
                          </Badge>
                          <p className="text-xs text-muted-foreground mt-1">{rec.description}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
          {preventiveRecs.length > 0 && (
            <Card>
              <CardContent className="p-4 space-y-2">
                <p className="text-sm font-semibold flex items-center gap-2">
                  <Shield className="h-4 w-4 text-primary" /> Prevenção
                </p>
                {preventiveRecs.map((rec, i) => {
                  const Icon = categoryIcons[rec.category] || Shield;
                  return (
                    <div key={i} className={cn("p-3 rounded-lg border", priorityColors[rec.priority])}>
                      <div className="flex items-start gap-2">
                        <Icon className="h-4 w-4 mt-0.5 shrink-0 text-foreground/70" />
                        <div>
                          <span className="text-sm font-semibold text-foreground">{rec.title}</span>
                          <Badge variant="outline" className="text-[9px] px-1.5 ml-2">
                            {rec.priority === "high" ? "Alta" : rec.priority === "medium" ? "Média" : "Baixa"}
                          </Badge>
                          <p className="text-xs text-muted-foreground mt-1">{rec.description}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ─── INTEGRAÇÕES ─── */}
      <Section title="Integrações">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {integrationItems.map(item => (
            <HubCard key={item.to} {...item} />
          ))}
        </div>
      </Section>

      {/* ─── ADMIN ─── */}
      {isAdmin && (
        <Section title="Administração" accent>
          <div className="grid grid-cols-3 gap-3">
            {adminItems.map(item => (
              <HubCard key={item.to} {...item} />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children, accent }: { title: string; children: React.ReactNode; accent?: boolean }) {
  return (
    <div>
      <h2 className={cn(
        "text-xs font-semibold uppercase tracking-wider mb-3",
        accent ? "text-destructive/70" : "text-muted-foreground"
      )}>
        {title}
      </h2>
      {children}
    </div>
  );
}

function HubCard({ to, icon: Icon, label, color }: { to: string; icon: typeof User; label: string; color: string }) {
  return (
    <Link to={to}>
      <Card className="hover:shadow-md hover:scale-[1.02] transition-all cursor-pointer group h-full">
        <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
          <div className="p-2 rounded-xl bg-muted/50 group-hover:bg-primary/10 transition-colors">
            <Icon className={cn("h-5 w-5", color)} />
          </div>
          <span className="text-xs font-medium text-foreground leading-tight">{label}</span>
        </CardContent>
      </Card>
    </Link>
  );
}

function MiniStat({ icon: Icon, value, label, to }: { icon: typeof TestTubes; value: number; label: string; to: string }) {
  return (
    <Link to={to}>
      <Card className="hover:shadow-sm transition-shadow h-full">
        <CardContent className="p-3 text-center">
          <Icon className="h-4 w-4 text-primary mx-auto mb-1" />
          <p className="text-lg font-bold text-foreground">{value}</p>
          <p className="text-[10px] text-muted-foreground">{label}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
