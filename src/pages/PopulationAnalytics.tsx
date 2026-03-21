import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import {
  BarChart3, Users, Heart, Activity, ArrowLeft, Loader2, TrendingUp, AlertTriangle, RefreshCw
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend
} from "recharts";

interface OrgOption { id: string; name: string; }

interface AnalyticsData {
  id: string;
  period_start: string;
  period_end: string;
  total_patients: number;
  active_patients: number;
  avg_health_score: number | null;
  top_conditions: any[];
  parameter_distribution: Record<string, any>;
  age_distribution: Record<string, number>;
  gender_distribution: Record<string, number>;
  alert_summary: Record<string, number>;
}

const COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];
const FIXED_COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6"];

export default function PopulationAnalytics() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<string>("");
  const [analytics, setAnalytics] = useState<AnalyticsData[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate("/login", { replace: true });
  }, [authLoading, user]);

  useEffect(() => {
    if (user) fetchOrgs();
  }, [user]);

  useEffect(() => {
    if (selectedOrg) fetchAnalytics();
  }, [selectedOrg]);

  const fetchOrgs = async () => {
    const { data } = await supabase.from("organizations" as any).select("id, name").order("name");
    const list = (data as any[]) || [];
    setOrgs(list);
    if (list.length > 0) setSelectedOrg(list[0].id);
    setLoading(false);
  };

  const fetchAnalytics = async () => {
    const { data } = await supabase
      .from("population_analytics" as any)
      .select("*")
      .eq("org_id", selectedOrg)
      .order("period_start", { ascending: false })
      .limit(12);
    setAnalytics((data as any[]) || []);
  };

  const generateSnapshot = async () => {
    if (!selectedOrg) return;
    setGenerating(true);

    // Fetch patients for this user (in org context)
    const { data: patients } = await supabase.from("patients").select("id, full_name, birth_date, gender, chronic_conditions");
    const patientList = patients || [];

    // Fetch latest health scores
    const { data: scores } = await supabase.from("health_scores").select("patient_id, overall_score").order("calculated_at", { ascending: false });

    // Fetch alerts
    const { data: alerts } = await supabase.from("health_alerts").select("severity, alert_type");

    // Age distribution
    const ageDist: Record<string, number> = { "0-17": 0, "18-30": 0, "31-45": 0, "46-60": 0, "60+": 0 };
    const now = new Date();
    patientList.forEach(p => {
      if (!p.birth_date) return;
      const age = Math.floor((now.getTime() - new Date(p.birth_date).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
      if (age < 18) ageDist["0-17"]++;
      else if (age <= 30) ageDist["18-30"]++;
      else if (age <= 45) ageDist["31-45"]++;
      else if (age <= 60) ageDist["46-60"]++;
      else ageDist["60+"]++;
    });

    // Gender distribution
    const genderDist: Record<string, number> = {};
    patientList.forEach(p => {
      const g = p.gender || "Não informado";
      genderDist[g] = (genderDist[g] || 0) + 1;
    });

    // Top conditions
    const condMap: Record<string, number> = {};
    patientList.forEach(p => {
      if (p.chronic_conditions) {
        p.chronic_conditions.split(",").forEach((c: string) => {
          const cond = c.trim();
          if (cond) condMap[cond] = (condMap[cond] || 0) + 1;
        });
      }
    });
    const topConditions = Object.entries(condMap).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, count]) => ({ name, count }));

    // Avg health score
    const scoreMap: Record<string, number> = {};
    (scores || []).forEach(s => {
      if (!scoreMap[s.patient_id]) scoreMap[s.patient_id] = s.overall_score;
    });
    const scoreValues = Object.values(scoreMap);
    const avgScore = scoreValues.length > 0 ? Math.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length) : null;

    // Alert summary
    const alertSummary: Record<string, number> = { high: 0, medium: 0, low: 0 };
    (alerts || []).forEach(a => {
      alertSummary[a.severity] = (alertSummary[a.severity] || 0) + 1;
    });

    const today = new Date();
    const monthAgo = new Date(today);
    monthAgo.setMonth(monthAgo.getMonth() - 1);

    const { error } = await supabase.from("population_analytics" as any).insert({
      org_id: selectedOrg,
      period_start: monthAgo.toISOString().split("T")[0],
      period_end: today.toISOString().split("T")[0],
      total_patients: patientList.length,
      active_patients: scoreValues.length,
      avg_health_score: avgScore,
      top_conditions: topConditions,
      age_distribution: ageDist,
      gender_distribution: genderDist,
      alert_summary: alertSummary,
    } as any);

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Snapshot gerado!" });
      fetchAnalytics();
    }
    setGenerating(false);
  };

  const latest = analytics[0] as AnalyticsData | undefined;

  const ageData = latest ? Object.entries(latest.age_distribution).map(([name, value]) => ({ name, value })) : [];
  const genderData = latest ? Object.entries(latest.gender_distribution).map(([name, value]) => ({ name, value })) : [];
  const condData = (latest?.top_conditions || []) as { name: string; count: number }[];
  const alertData = latest ? Object.entries(latest.alert_summary).map(([name, value]) => ({ name: name === "high" ? "Alto" : name === "medium" ? "Médio" : "Baixo", value })) : [];

  // Trend data from multiple snapshots
  const trendData = [...analytics].reverse().map(a => ({
    period: a.period_end,
    score: a.avg_health_score || 0,
    patients: a.total_patients,
  }));

  if (authLoading || loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/org")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <BarChart3 className="h-7 w-7 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">Analytics Populacional</h1>
              <p className="text-sm text-muted-foreground">Dados agregados e anonimizados da organização</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Select value={selectedOrg} onValueChange={setSelectedOrg}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Organização" /></SelectTrigger>
              <SelectContent>
                {orgs.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button onClick={generateSnapshot} disabled={generating || !selectedOrg}>
              {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Gerar Snapshot
            </Button>
          </div>
        </div>

        {!latest ? (
          <Card><CardContent className="py-12 text-center">
            <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
            <h2 className="text-lg font-semibold mb-2">Sem dados de analytics</h2>
            <p className="text-sm text-muted-foreground mb-4">Gere um snapshot para visualizar os dados populacionais.</p>
            <Button onClick={generateSnapshot} disabled={generating}>
              <RefreshCw className="h-4 w-4 mr-2" />Gerar Primeiro Snapshot
            </Button>
          </CardContent></Card>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card><CardContent className="p-4 text-center">
                <Users className="h-5 w-5 text-primary mx-auto mb-1" />
                <p className="text-2xl font-bold">{latest.total_patients}</p>
                <p className="text-xs text-muted-foreground">Total Pacientes</p>
              </CardContent></Card>
              <Card><CardContent className="p-4 text-center">
                <Activity className="h-5 w-5 text-green-500 mx-auto mb-1" />
                <p className="text-2xl font-bold">{latest.active_patients}</p>
                <p className="text-xs text-muted-foreground">Com Health Score</p>
              </CardContent></Card>
              <Card><CardContent className="p-4 text-center">
                <Heart className="h-5 w-5 text-red-500 mx-auto mb-1" />
                <p className="text-2xl font-bold">{latest.avg_health_score ?? "—"}</p>
                <p className="text-xs text-muted-foreground">Score Médio</p>
              </CardContent></Card>
              <Card><CardContent className="p-4 text-center">
                <AlertTriangle className="h-5 w-5 text-amber-500 mx-auto mb-1" />
                <p className="text-2xl font-bold">{Object.values(latest.alert_summary).reduce((a: number, b: any) => a + (b as number), 0)}</p>
                <p className="text-xs text-muted-foreground">Alertas Ativos</p>
              </CardContent></Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Age Distribution */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Distribuição por Idade</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={ageData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" fontSize={11} />
                      <YAxis fontSize={11} />
                      <Tooltip />
                      <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Gender Distribution */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Distribuição por Sexo</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={genderData} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        {genderData.map((_, i) => <Cell key={i} fill={FIXED_COLORS[i % FIXED_COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Top Conditions */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Condições Mais Frequentes</CardTitle></CardHeader>
                <CardContent>
                  {condData.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-6">Sem dados de condições crônicas</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={condData} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" fontSize={11} />
                        <YAxis type="category" dataKey="name" width={120} fontSize={10} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              {/* Alerts by Severity */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Alertas por Gravidade</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={alertData} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        <Cell fill="#ef4444" />
                        <Cell fill="#f59e0b" />
                        <Cell fill="#22c55e" />
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Trend */}
            {trendData.length > 1 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" />Evolução Temporal</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="period" fontSize={10} />
                      <YAxis fontSize={11} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="score" stroke="#6366f1" name="Health Score Médio" strokeWidth={2} />
                      <Line type="monotone" dataKey="patients" stroke="#22c55e" name="Total Pacientes" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
