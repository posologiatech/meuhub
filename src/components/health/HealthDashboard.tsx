import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import {
  User, Stethoscope, CalendarDays, TestTubes, ScanLine, Pill,
  Activity, RefreshCw, Loader2, ArrowUp, ArrowDown, TrendingUp,
  AlertTriangle, CheckCircle2, Clock, Lightbulb, Shield, Heart,
  Dumbbell, Apple, FlaskConical, UserCheck, Users, BarChart3, ClipboardList,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import HealthAvatar, { type BodyRegion } from "./HealthAvatar";
import HealthScore from "./HealthScore";
import ShareDialog from "./ShareDialog";
import HealthAlerts from "./HealthAlerts";
import PatientAccessManager from "./PatientAccessManager";
import TriageChatDialog from "./TriageChatDialog";
import { cn } from "@/lib/utils";

// ── Types ────────────────────────────────────────────────────────────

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

interface RecentAppointment {
  id: string;
  date_time: string;
  chief_complaint: string;
  status: string;
  health_professionals?: { full_name: string } | null;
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

// ── Main component ──────────────────────────────────────────────────

export default function HealthDashboard() {
  const { role } = useUserRole();

  if (role === "clinic_admin") return <ClinicAdminDashboard />;
  if (role === "professional") return <ProfessionalDashboard />;
  return <PatientDashboard />;
}

// ── Patient Dashboard ───────────────────────────────────────────────

function PatientDashboard() {
  const { user } = useAuth();
  const { patients, selectedPatientId, selectedPatient, loading: patientsLoading } = usePatient();
  const [summary, setSummary] = useState<HealthSummaryData | null>(null);
  const [recentAppointments, setRecentAppointments] = useState<RecentAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const fetchBase = useCallback(async () => {
    if (!user || !selectedPatientId) return;
    const apptRes = await supabase.from("appointments").select("id, date_time, chief_complaint, status, health_professionals(full_name)").eq("user_id", user.id).eq("patient_id", selectedPatientId).order("date_time", { ascending: false }).limit(5);
    setRecentAppointments((apptRes.data as any[]) || []);
    setLoading(false);
  }, [user, selectedPatientId]);

  const fetchSummary = useCallback(async (patientId: string) => {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke("health-summary", { body: { patient_id: patientId } });
      if (error) throw error;
      setSummary(data as HealthSummaryData);
    } catch (e: any) {
      console.error("Health summary error:", e);
      toast({ title: "Erro ao gerar resumo", description: e?.message, variant: "destructive" });
    }
    setAnalyzing(false);
  }, []);

  useEffect(() => { fetchBase(); }, [fetchBase]);
  useEffect(() => {
    if (selectedPatientId) { setSummary(null); fetchSummary(selectedPatientId); }
  }, [selectedPatientId, fetchSummary]);

  if (loading || patientsLoading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  if (patients.length === 0) {
    return (
      <div className="text-center py-20">
        <User className="h-12 w-12 text-muted-foreground/40 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-foreground mb-2">Bem-vindo ao HealthCenter</h2>
        <p className="text-muted-foreground mb-4">Aguarde o cadastro pelo seu profissional de saúde.</p>
      </div>
    );
  }

  const overallConfig = statusConfig[summary?.overall_status || "good"];
  const OverallIcon = overallConfig.icon;
  const currentRecs = (summary?.recommendations || []).filter(r => r.type === "current");
  const preventiveRecs = (summary?.recommendations || []).filter(r => r.type === "preventive");
  const getInitials = (name: string) => name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          {selectedPatient && (
            <Avatar className="h-12 w-12 border border-border">
              {selectedPatient.avatar_url && <AvatarImage src={selectedPatient.avatar_url} />}
              <AvatarFallback>{getInitials(selectedPatient.full_name)}</AvatarFallback>
            </Avatar>
          )}
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Minha Saúde</h1>
            <p className="text-muted-foreground mt-0.5">Olá, {selectedPatient?.full_name || "Paciente"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ShareDialog />
          <Button variant="outline" onClick={() => fetchSummary(selectedPatientId)} disabled={analyzing}>
            {analyzing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Atualizar
          </Button>
        </div>
      </div>

      {/* Overall status */}
      {summary && (
        <Card className={cn("mb-6 border", overallConfig.class)}>
          <CardContent className="flex items-start gap-4 p-5">
            <OverallIcon className="h-6 w-6 mt-0.5 shrink-0" />
            <div>
              <h3 className="font-semibold">Status Geral: {overallConfig.label}</h3>
              <p className="text-sm mt-1 opacity-80">{summary.overall_summary}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <HealthAlerts />
      <div className="mb-6"><HealthScore /></div>

      {/* Avatar + Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />Avatar de Saúde
            </CardTitle>
          </CardHeader>
          <CardContent>
            {analyzing ? (
              <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : (
              <HealthAvatar regions={summary?.regions || []} />
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-2 space-y-4">
          {summary?.stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard icon={TestTubes} label="Exames Lab" value={summary.stats.total_lab_exams} to="/health/exams" />
              <StatCard icon={ScanLine} label="Imagem" value={summary.stats.total_imaging_exams} to="/health/imaging" />
              <StatCard icon={Pill} label="Medicamentos" value={summary.stats.active_medications} to="/health/prescriptions" />
              <StatCard icon={CalendarDays} label="Consultas" value={summary.stats.total_appointments} to="/health/appointments" />
            </div>
          )}

          {summary?.abnormal_params && summary.abnormal_params.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-destructive" />Parâmetros Alterados
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2">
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

          {recentAppointments.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />Consultas Recentes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {recentAppointments.slice(0, 3).map(a => (
                    <div key={a.id} className="flex items-center justify-between py-1.5 px-3 rounded-md bg-muted/50">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium text-foreground shrink-0">
                          {format(new Date(a.date_time), "dd/MM/yy", { locale: ptBR })}
                        </span>
                        {a.health_professionals && (
                          <span className="text-sm text-muted-foreground truncate">Dr(a). {a.health_professionals.full_name}</span>
                        )}
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {a.status === "scheduled" ? "Agendada" : a.status === "completed" ? "Realizada" : "Cancelada"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Recommendations */}
      {summary && (currentRecs.length > 0 || preventiveRecs.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {currentRecs.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2"><Lightbulb className="h-4 w-4 text-yellow-500" />Soluções para Problemas Atuais</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {currentRecs.map((rec, i) => {
                  const Icon = categoryIcons[rec.category] || Lightbulb;
                  return (
                    <div key={i} className={cn("p-3 rounded-lg border", priorityColors[rec.priority])}>
                      <div className="flex items-start gap-2">
                        <Icon className="h-4 w-4 mt-0.5 shrink-0 text-foreground/70" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">{rec.title}</span>
                            <Badge variant="outline" className="text-[9px] px-1.5">
                              {rec.priority === "high" ? "Alta" : rec.priority === "medium" ? "Média" : "Baixa"}
                            </Badge>
                          </div>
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
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2"><Shield className="h-4 w-4 text-primary" />Prevenção e Cuidados Futuros</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {preventiveRecs.map((rec, i) => {
                  const Icon = categoryIcons[rec.category] || Shield;
                  return (
                    <div key={i} className={cn("p-3 rounded-lg border", priorityColors[rec.priority])}>
                      <div className="flex items-start gap-2">
                        <Icon className="h-4 w-4 mt-0.5 shrink-0 text-foreground/70" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">{rec.title}</span>
                            <Badge variant="outline" className="text-[9px] px-1.5">
                              {rec.priority === "high" ? "Alta" : rec.priority === "medium" ? "Média" : "Baixa"}
                            </Badge>
                          </div>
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

      <div className="mb-6"><PatientAccessManager /></div>

      {/* Triage CTA */}
      <Card className="mb-6 border-primary/20 bg-primary/5">
        <CardContent className="flex items-center justify-between p-5">
          <div>
            <h3 className="font-semibold text-foreground">Triagem de Sintomas</h3>
            <p className="text-sm text-muted-foreground mt-0.5">Use o assistente de IA para avaliar a urgência dos seus sintomas.</p>
          </div>
          <TriageChatDialog />
        </CardContent>
      </Card>

      {/* Quick links */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <QuickLink to="/health/appointments" icon={CalendarDays} label="Consultas" />
        <QuickLink to="/health/exams" icon={TestTubes} label="Exames" />
        <QuickLink to="/health/imaging" icon={ScanLine} label="Imagem" />
        <QuickLink to="/health/prescriptions" icon={Pill} label="Prescrições" />
        <QuickLink to="/health/triage" icon={Activity} label="Triagem IA" />
      </div>
    </div>
  );
}

// ── Professional Dashboard ──────────────────────────────────────────

function ProfessionalDashboard() {
  const { user } = useAuth();
  const { selectedPatient } = usePatient();
  const [todayCount, setTodayCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [totalPatients, setTotalPatients] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchStats = async () => {
      const today = new Date().toISOString().slice(0, 10);

      const [apptRes, patientsRes] = await Promise.all([
        supabase.from("appointments").select("id, status, date_time").eq("user_id", user.id),
        supabase.from("patients").select("id").eq("user_id", user.id),
      ]);

      const appts = (apptRes.data as any[]) || [];
      setTodayCount(appts.filter(a => a.date_time?.startsWith(today)).length);
      setPendingCount(appts.filter(a => a.status === "scheduled").length);
      setTotalPatients((patientsRes.data || []).length);
      setLoading(false);
    };
    fetchStats();
  }, [user]);

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Painel Clínico</h1>
        <p className="text-muted-foreground mt-0.5">
          {selectedPatient ? `Paciente: ${selectedPatient.full_name}` : "Selecione um paciente na sidebar para iniciar o atendimento"}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={CalendarDays} label="Consultas Hoje" value={todayCount} to="/health/clinic-agenda" />
        <StatCard icon={Clock} label="Agendamentos Pendentes" value={pendingCount} to="/health/clinic-queue" />
        <StatCard icon={Users} label="Total de Pacientes" value={totalPatients} to="/health/patient" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <QuickLink to="/health/clinic-agenda" icon={CalendarDays} label="Agenda" />
        <QuickLink to="/health/clinic-queue" icon={ClipboardList} label="Fila" />
        <QuickLink to="/health/medical-record" icon={Activity} label="Prontuário" />
        <QuickLink to="/health/digital-prescription" icon={Pill} label="Prescrição" />
        <QuickLink to="/health/patient" icon={User} label="Pacientes" />
      </div>
    </div>
  );
}

// ── Clinic Admin Dashboard ──────────────────────────────────────────

function ClinicAdminDashboard() {
  const { user } = useAuth();
  const { userOrg } = usePatient();
  const [teamCount, setTeamCount] = useState(0);
  const [totalPatients, setTotalPatients] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !userOrg) { setLoading(false); return; }
    const fetchStats = async () => {
      const [membersRes, patientsRes] = await Promise.all([
        supabase.from("org_members").select("id").eq("org_id", userOrg.id),
        supabase.from("patients").select("id").eq("user_id", user.id),
      ]);
      setTeamCount((membersRes.data || []).length);
      setTotalPatients((patientsRes.data || []).length);
      setLoading(false);
    };
    fetchStats();
  }, [user, userOrg]);

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Gestão da Clínica</h1>
        <p className="text-muted-foreground mt-0.5">{userOrg?.name || "Organização"}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={Users} label="Membros da Equipe" value={teamCount} to="/health/professionals" />
        <StatCard icon={User} label="Pacientes Cadastrados" value={totalPatients} to="/health/waiting-list" />
        <StatCard icon={BarChart3} label="Analytics" value={0} to="/health/analytics" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <QuickLink to="/health/professionals" icon={Stethoscope} label="Médicos" />
        <QuickLink to="/health/waiting-list" icon={Clock} label="Lista de Espera" />
        <QuickLink to="/health/analytics" icon={BarChart3} label="Analytics" />
        <QuickLink to="/health/lgpd" icon={Shield} label="LGPD" />
      </div>
    </div>
  );
}

// ── Shared components ───────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, to }: { icon: typeof TestTubes; label: string; value: number; to: string }) {
  return (
    <Link to={to}>
      <Card className="hover:shadow-sm transition-shadow">
        <CardContent className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Icon className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-2xl font-bold text-foreground">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function QuickLink({ to, icon: Icon, label }: { to: string; icon: typeof CalendarDays; label: string }) {
  return (
    <Link to={to}>
      <Card className="hover:shadow-sm transition-shadow cursor-pointer">
        <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
          <div className="p-2 rounded-full bg-primary/10">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <span className="text-xs font-medium text-foreground">{label}</span>
        </CardContent>
      </Card>
    </Link>
  );
}
