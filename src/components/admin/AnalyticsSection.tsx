import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  RefreshCw,
  Globe,
  FolderOpen,
  ToggleRight,
  TrendingUp,
  Users,
  MousePointerClick,
  Brain,
  DollarSign,
  ChevronDown,
  ChevronUp,
  Clock,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type { Service, Category } from "@/hooks/useServices";
import {
  useServiceClicks,
  useServiceMetrics,
  type ServiceMetric,
} from "@/hooks/useServiceMetrics";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AnalyticsSectionProps {
  services: Service[];
  categories: Category[];
}

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--accent))",
  "hsl(var(--destructive))",
  "hsl(142 76% 36%)",
  "hsl(38 92% 50%)",
  "hsl(280 65% 60%)",
];

export function AnalyticsSection({ services, categories }: AnalyticsSectionProps) {
  const { data: clicks = [] } = useServiceClicks(30);
  const { data: metrics = [], refetch: refetchMetrics } = useServiceMetrics();
  const [expandedService, setExpandedService] = useState<string | null>(null);
  const [collecting, setCollecting] = useState(false);

  const handleCollectMetrics = async () => {
    setCollecting(true);
    try {
      const { data, error } = await supabase.functions.invoke("collect-metrics");
      if (error) throw error;
      const summary = data?.summary;
      if (summary) {
        toast.success(
          `Coleta finalizada: ${summary.succeeded} ok, ${summary.failed} falha(s), ${summary.skipped} ignorado(s)`
        );
        if (data.details) {
          data.details
            .filter((d: any) => d.status === "error")
            .forEach((d: any) => toast.error(`${d.service}: ${d.message}`));
        }
      }
      refetchMetrics();
    } catch (err) {
      toast.error("Erro ao coletar métricas");
      console.error(err);
    } finally {
      setCollecting(false);
    }
  };

  const activeServices = services.filter((s) => s.is_active).length;
  const inactiveServices = services.filter((s) => !s.is_active).length;

  // Services per category
  const perCategory = categories.map((cat) => ({
    name: cat.name,
    count: services.filter((s) => s.category_id === cat.id).length,
  }));
  const uncategorized = services.filter((s) => !s.category_id).length;

  // Most recent service
  const sorted = [...services].sort(
    (a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
  );
  const newest = sorted[0];

  // Aggregate metrics per service (latest date)
  const latestMetrics: Record<string, ServiceMetric> = {};
  metrics.forEach((m) => {
    if (!latestMetrics[m.service_id] || m.metric_date > latestMetrics[m.service_id].metric_date) {
      latestMetrics[m.service_id] = m;
    }
  });

  // Totals
  const totalClicks = clicks.reduce((sum, c) => sum + c.total_clicks, 0);
  const totalUsers = Object.values(latestMetrics).reduce((s, m) => s + m.total_users, 0);
  const totalSubscribers = Object.values(latestMetrics).reduce((s, m) => s + m.subscribers, 0);
  const totalRevenue = Object.values(latestMetrics).reduce((s, m) => s + Number(m.revenue_usd), 0);
  const totalMRR = Object.values(latestMetrics).reduce((s, m) => s + Number(m.mrr_usd), 0);
  const totalAiRequests = Object.values(latestMetrics).reduce((s, m) => s + m.ai_requests, 0);
  const totalAiCost = Object.values(latestMetrics).reduce((s, m) => s + Number(m.ai_cost_usd), 0);

  // Click chart data
  const clickChartData = services
    .map((s) => ({
      name: s.name.length > 15 ? s.name.slice(0, 15) + "…" : s.name,
      cliques: clicks.find((c) => c.service_id === s.id)?.total_clicks || 0,
    }))
    .sort((a, b) => b.cliques - a.cliques)
    .slice(0, 10);

  // Revenue pie data
  const revenuePieData = services
    .map((s) => ({
      name: s.name,
      value: Number(latestMetrics[s.id]?.revenue_usd || 0),
    }))
    .filter((d) => d.value > 0);

  // Metrics timeline for expanded service
  const getServiceTimeline = (serviceId: string) =>
    metrics
      .filter((m) => m.service_id === serviceId)
      .sort((a, b) => a.metric_date.localeCompare(b.metric_date))
      .slice(-30);

  const maxCount = Math.max(...perCategory.map((c) => c.count), 1);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">Analytics do Ecossistema</h2>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCollectMetrics}
          disabled={collecting}
          className="gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${collecting ? "animate-spin" : ""}`} />
          {collecting ? "Coletando..." : "Atualizar Métricas"}
        </Button>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Visão Geral</TabsTrigger>
          <TabsTrigger value="clicks">Cliques</TabsTrigger>
          <TabsTrigger value="financial">Financeiro</TabsTrigger>
          <TabsTrigger value="services">Por Serviço</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard icon={Globe} label="Total de Serviços" value={services.length} />
            <KPICard icon={ToggleRight} label="Ativos" value={activeServices} color="text-accent" />
            <KPICard icon={MousePointerClick} label="Cliques (30d)" value={totalClicks} color="text-primary" />
            <KPICard icon={Users} label="Usuários Total" value={totalUsers} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard icon={Users} label="Assinantes" value={totalSubscribers} color="text-accent" />
            <KPICard icon={DollarSign} label="MRR" value={`$${totalMRR.toFixed(2)}`} color="text-accent" />
            <KPICard icon={Brain} label="Requisições IA" value={totalAiRequests} />
            <KPICard icon={DollarSign} label="Custo IA" value={`$${totalAiCost.toFixed(2)}`} color="text-destructive" />
          </div>

          {/* Category bar chart */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Serviços por Categoria
            </h3>
            <div className="space-y-3">
              {perCategory.map((item) => (
                <div key={item.name} className="flex items-center gap-3">
                  <span className="w-36 truncate text-sm text-foreground">{item.name}</span>
                  <div className="flex-1 h-6 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${(item.count / maxCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-sm font-semibold text-foreground">{item.count}</span>
                </div>
              ))}
              {uncategorized > 0 && (
                <div className="flex items-center gap-3">
                  <span className="w-36 truncate text-sm text-muted-foreground italic">Sem categoria</span>
                  <div className="flex-1 h-6 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-muted-foreground/30 transition-all"
                      style={{ width: `${(uncategorized / maxCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-sm font-semibold text-muted-foreground">{uncategorized}</span>
                </div>
              )}
            </div>
          </div>

          {newest && (
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <TrendingUp className="h-4 w-4" />
                <span className="text-sm">Último serviço adicionado</span>
              </div>
              <p className="font-semibold text-foreground">{newest.name}</p>
              <p className="text-sm text-muted-foreground truncate">{newest.url}</p>
            </div>
          )}
        </TabsContent>

        {/* CLICKS TAB */}
        <TabsContent value="clicks" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <KPICard icon={MousePointerClick} label="Total Cliques (30d)" value={totalClicks} color="text-primary" />
            <KPICard
              icon={TrendingUp}
              label="Média por Serviço"
              value={services.length ? (totalClicks / services.length).toFixed(1) : "0"}
            />
            <KPICard
              icon={Globe}
              label="Serviços com Cliques"
              value={clicks.filter((c) => c.total_clicks > 0).length}
            />
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Top 10 — Cliques nos últimos 30 dias
            </h3>
            {clickChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={clickChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      color: "hsl(var(--foreground))",
                    }}
                  />
                  <Bar dataKey="cliques" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-muted-foreground py-8">Nenhum clique registrado ainda.</p>
            )}
          </div>
        </TabsContent>

        {/* FINANCIAL TAB */}
        <TabsContent value="financial" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard icon={DollarSign} label="Receita Total" value={`$${totalRevenue.toFixed(2)}`} color="text-accent" />
            <KPICard icon={DollarSign} label="MRR Total" value={`$${totalMRR.toFixed(2)}`} color="text-primary" />
            <KPICard icon={Brain} label="Custo IA Total" value={`$${totalAiCost.toFixed(2)}`} color="text-destructive" />
            <KPICard
              icon={TrendingUp}
              label="Margem (Receita - IA)"
              value={`$${(totalRevenue - totalAiCost).toFixed(2)}`}
              color={totalRevenue - totalAiCost >= 0 ? "text-accent" : "text-destructive"}
            />
          </div>

          {revenuePieData.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Distribuição de Receita por Serviço
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={revenuePieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    outerRadius={100}
                    dataKey="value"
                  >
                    {revenuePieData.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => `$${value.toFixed(2)}`}
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      color: "hsl(var(--foreground))",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {revenuePieData.length === 0 && (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
              Nenhum dado financeiro disponível. Os serviços precisam enviar métricas via API.
            </div>
          )}
        </TabsContent>

        {/* PER SERVICE TAB */}
        <TabsContent value="services" className="space-y-4">
          {services.length === 0 && (
            <p className="text-center text-muted-foreground py-8">Nenhum serviço cadastrado.</p>
          )}
          {services.map((svc) => {
            const svcClicks = clicks.find((c) => c.service_id === svc.id)?.total_clicks || 0;
            const m = latestMetrics[svc.id];
            const isExpanded = expandedService === svc.id;
            const timeline = isExpanded ? getServiceTimeline(svc.id) : [];

            return (
              <div key={svc.id} className="rounded-xl border border-border bg-card overflow-hidden">
                <button
                  onClick={() => setExpandedService(isExpanded ? null : svc.id)}
                  className="w-full flex items-center justify-between p-4 hover:bg-muted/40 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-foreground">{svc.name}</span>
                    {!svc.is_active && (
                      <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                        Inativo
                      </span>
                    )}
                    {m ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-xs text-accent">
                        <Clock className="h-3 w-3" />
                        {formatDistanceToNow(new Date(m.metric_date), { addSuffix: true, locale: ptBR })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        Sem dados
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-muted-foreground">{svcClicks} cliques</span>
                    {m && <span className="text-sm text-muted-foreground">{m.total_users} usuários</span>}
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-border p-4 space-y-4">
                    {m ? (
                      <>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <MiniKPI label="Usuários" value={m.total_users} />
                          <MiniKPI label="Ativos" value={m.active_users} />
                          <MiniKPI label="Assinantes" value={m.subscribers} />
                          <MiniKPI label="Cliques (30d)" value={svcClicks} />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <MiniKPI label="Receita" value={`$${Number(m.revenue_usd).toFixed(2)}`} />
                          <MiniKPI label="MRR" value={`$${Number(m.mrr_usd).toFixed(2)}`} />
                          <MiniKPI label="Req. IA" value={m.ai_requests} />
                          <MiniKPI label="Custo IA" value={`$${Number(m.ai_cost_usd).toFixed(2)}`} />
                        </div>

                        {timeline.length > 1 && (
                          <div className="rounded-lg border border-border p-4">
                            <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-3">
                              Histórico de Usuários
                            </h4>
                            <ResponsiveContainer width="100%" height={200}>
                              <LineChart data={timeline}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis
                                  dataKey="metric_date"
                                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                                />
                                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                                <Tooltip
                                  contentStyle={{
                                    background: "hsl(var(--card))",
                                    border: "1px solid hsl(var(--border))",
                                    borderRadius: "8px",
                                    color: "hsl(var(--foreground))",
                                  }}
                                />
                                <Line
                                  type="monotone"
                                  dataKey="total_users"
                                  stroke="hsl(var(--primary))"
                                  strokeWidth={2}
                                  name="Usuários"
                                />
                                <Line
                                  type="monotone"
                                  dataKey="subscribers"
                                  stroke="hsl(var(--accent))"
                                  strokeWidth={2}
                                  name="Assinantes"
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        Nenhuma métrica reportada. Este serviço precisa enviar dados via a API
                        <code className="mx-1 px-1.5 py-0.5 rounded bg-muted text-xs">report-metrics</code>.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// --- Sub-components ---

function KPICard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" />
        <span className="text-sm">{label}</span>
      </div>
      <p className={`mt-2 text-3xl font-bold ${color || "text-foreground"}`}>{value}</p>
    </div>
  );
}

function MiniKPI({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold text-foreground">{value}</p>
    </div>
  );
}
