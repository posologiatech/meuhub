import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Brain, Loader2, Moon, Heart, Activity, Sparkles, TrendingUp, AlertTriangle, CheckCircle2, XCircle, RefreshCw, ChevronRight, History, Clock, Trash2 } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, Tooltip } from "recharts";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useQuery, useQueryClient } from "@tanstack/react-query";

interface Vital {
  id: string;
  metric_type: string;
  value: number;
  value_secondary: number | null;
  unit: string;
  recorded_at: string;
  source: string;
  notes: string;
}

interface Indicator {
  label: string;
  value: string;
  status: "good" | "warning" | "critical";
  interpretation: string;
  metric_key?: string;
}

interface Insight {
  title: string;
  description: string;
  category: "sleep" | "heart" | "activity" | "general";
}

interface VitalsAnalysis {
  health_score?: number;
  sleep_score?: number;
  summary: string;
  indicators: Indicator[];
  insights: Insight[];
  recommendations: string[];
}

interface SavedAnalysis {
  id: string;
  health_score: number | null;
  summary: string | null;
  indicators: Indicator[];
  insights: Insight[];
  recommendations: string[];
  provider: string | null;
  created_at: string;
}

const categoryIcons = {
  sleep: Moon,
  heart: Heart,
  activity: Activity,
  general: TrendingUp,
};

const statusColors = {
  good: "text-emerald-400",
  warning: "text-amber-400",
  critical: "text-red-400",
};

const statusBg = {
  good: "bg-emerald-500/10 border-emerald-500/20",
  warning: "bg-amber-500/10 border-amber-500/20",
  critical: "bg-red-500/10 border-red-500/20",
};

const statusIcons = {
  good: CheckCircle2,
  warning: AlertTriangle,
  critical: XCircle,
};

const metricExplanations: Record<string, { title: string; description: string; reference: string }> = {
  heart_rate: {
    title: "Frequência Cardíaca",
    description: "A frequência cardíaca em repouso indica a eficiência do coração. Valores mais baixos geralmente indicam melhor condicionamento cardiovascular. Atletas podem ter FC de repouso entre 40-60 bpm.",
    reference: "Normal: 60-100 bpm em repouso",
  },
  sleep_hours: {
    title: "Horas de Sono",
    description: "A duração total do sono é fundamental para recuperação física e mental. Adultos precisam de 7-9 horas por noite. Sono insuficiente está associado a riscos cardiovasculares e metabólicos.",
    reference: "Recomendado: 7-9 horas/noite",
  },
  sleep_bpm: {
    title: "FC durante o Sono",
    description: "A frequência cardíaca durante o sono deve ser significativamente menor que em vigília. Valores elevados podem indicar estresse, apneia do sono ou consumo de álcool/cafeína.",
    reference: "Normal: 10-20 bpm abaixo da FC de repouso",
  },
  hrv: {
    title: "Variabilidade da Frequência Cardíaca",
    description: "HRV mede a variação entre batimentos cardíacos e reflete a saúde do sistema nervoso autônomo. Valores mais altos indicam melhor capacidade de adaptação ao estresse e boa recuperação.",
    reference: "Varia por idade. Geral: 20-100+ ms",
  },
  steps: {
    title: "Passos Diários",
    description: "A contagem de passos é um indicador de atividade física diária. Estudos mostram benefícios progressivos até 10.000 passos/dia, com reduções significativas em mortalidade a partir de 7.000.",
    reference: "Meta recomendada: 7.000-10.000 passos/dia",
  },
  sleep_efficiency: {
    title: "Eficiência do Sono",
    description: "Porcentagem do tempo na cama efetivamente dormindo. Valores abaixo de 85% podem indicar insônia ou fragmentação do sono. Acima de 90% é considerado excelente.",
    reference: "Bom: >85%, Excelente: >90%",
  },
  sleep_deep: {
    title: "Sono Profundo",
    description: "O sono profundo (ondas lentas) é essencial para recuperação física, consolidação de memória e liberação de hormônio do crescimento. Deve representar 15-25% do sono total.",
    reference: "Ideal: 1-2 horas por noite (15-25% do total)",
  },
  spo2: {
    title: "Saturação de Oxigênio",
    description: "Mede a porcentagem de hemoglobina saturada com oxigênio. Valores baixos durante o sono podem indicar apneia do sono. Quedas significativas requerem avaliação médica.",
    reference: "Normal: 95-100%",
  },
  waking_bpm: {
    title: "FC ao Despertar",
    description: "A frequência cardíaca nos primeiros minutos após acordar reflete a qualidade da recuperação noturna. Valores elevados podem indicar sono inadequado ou estresse.",
    reference: "Ideal: próximo à FC de repouso",
  },
  resp_rate: {
    title: "Frequência Respiratória",
    description: "Respirações por minuto em repouso. Alterações na taxa respiratória podem ser indicadores precoces de infecções respiratórias ou condições cardiovasculares.",
    reference: "Normal: 12-20 respirações/min",
  },
  sleep_quality: {
    title: "Qualidade do Sono",
    description: "Métrica composta que avalia a qualidade geral do sono considerando duração, eficiência, tempo acordado e fases do sono.",
    reference: "Varia por aplicativo/dispositivo",
  },
  blood_pressure: {
    title: "Pressão Arterial",
    description: "A pressão arterial é a força exercida pelo sangue nas paredes das artérias. Hipertensão não tratada aumenta risco de AVC, infarto e insuficiência renal.",
    reference: "Normal: <120/80 mmHg",
  },
  weight: {
    title: "Peso Corporal",
    description: "O acompanhamento regular do peso ajuda a identificar tendências e avaliar o impacto de mudanças na dieta e exercícios. Variações de 1-2kg são normais ao longo do dia.",
    reference: "Depende de altura, idade e composição corporal",
  },
};

function getScoreColor(score: number): string {
  if (score >= 80) return "text-emerald-400";
  if (score >= 60) return "text-amber-400";
  return "text-red-400";
}

function getScoreLabel(score: number): string {
  if (score >= 90) return "Excelente";
  if (score >= 80) return "Muito Bom";
  if (score >= 70) return "Bom";
  if (score >= 60) return "Regular";
  if (score >= 40) return "Atenção";
  return "Crítico";
}

interface Props {
  hasData: boolean;
  vitals?: Vital[];
}

export default function VitalsInsights({ hasData, vitals = [] }: Props) {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const queryClient = useQueryClient();
  const [analysis, setAnalysis] = useState<VitalsAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);
  const [selectedIndicator, setSelectedIndicator] = useState<Indicator | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);

  // Fetch saved analyses history
  const { data: savedAnalyses = [], refetch: refetchHistory } = useQuery({
    queryKey: ["vitals-analyses", user?.id, selectedPatientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vitals_analyses" as any)
        .select("*")
        .eq("user_id", user!.id)
        .eq("patient_id", selectedPatientId!)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as SavedAnalysis[];
    },
    enabled: !!user && !!selectedPatientId,
    staleTime: 2 * 60 * 1000,
  });

  // Load latest saved analysis on mount
  useEffect(() => {
    if (savedAnalyses.length > 0 && !analyzed && !analysis) {
      const latest = savedAnalyses[0];
      setAnalysis({
        health_score: latest.health_score ?? undefined,
        summary: latest.summary ?? "",
        indicators: latest.indicators ?? [],
        insights: latest.insights ?? [],
        recommendations: latest.recommendations ?? [],
      });
      setAnalyzed(true);
      setSelectedHistoryId(latest.id);
    }
  }, [savedAnalyses, analyzed, analysis]);

  const analyze = async () => {
    if (!user || !selectedPatientId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("analyze-vitals", {
        body: { patient_id: selectedPatientId },
      });
      if (error) {
        const statusCode = (error as any)?.context?.status || (error as any)?.status;
        if (statusCode === 402) {
          toast({ title: "Créditos insuficientes", description: "Configure uma API key de IA no painel admin ou adicione créditos ao Lovable.", variant: "destructive" });
          return;
        }
        if (statusCode === 429) {
          toast({ title: "Limite excedido", description: "Aguarde alguns instantes e tente novamente.", variant: "destructive" });
          return;
        }
        throw error;
      }
      if (data?.error) {
        toast({ title: "Erro na análise", description: data.error, variant: "destructive" });
        return;
      }
      if (data?.insights) {
        setAnalysis(data.insights);
        setAnalyzed(true);
        setSelectedHistoryId(null); // new analysis, will appear after refetch
        refetchHistory();
        if (data.provider) {
          console.log(`[VitalsInsights] AI provider used: ${data.provider}`);
        }
      } else {
        toast({ title: "Sem dados suficientes", description: data?.message || "Importe dados de wearables para gerar insights.", variant: "default" });
      }
    } catch (err: any) {
      console.error("Vitals analysis error:", err);
      toast({ title: "Erro na análise", description: err.message || "Tente novamente.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const loadHistoryItem = (item: SavedAnalysis) => {
    setAnalysis({
      health_score: item.health_score ?? undefined,
      summary: item.summary ?? "",
      indicators: item.indicators ?? [],
      insights: item.insights ?? [],
      recommendations: item.recommendations ?? [],
    });
    setAnalyzed(true);
    setSelectedHistoryId(item.id);
    setHistoryOpen(false);
  };

  const deleteHistoryItem = async (id: string) => {
    const { error } = await supabase.from("vitals_analyses" as any).delete().eq("id", id);
    if (error) {
      toast({ title: "Erro ao excluir", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Análise removida" });
      refetchHistory();
      if (selectedHistoryId === id) {
        setAnalysis(null);
        setAnalyzed(false);
        setSelectedHistoryId(null);
      }
    }
  };

  const getMetricData = (indicator: Indicator) => {
    const possibleKeys = indicator.metric_key
      ? [indicator.metric_key]
      : Object.keys(metricExplanations).filter(k =>
          indicator.label.toLowerCase().includes(metricExplanations[k]?.title?.toLowerCase().slice(0, 5) || "___")
        );

    let metricKey = possibleKeys[0] || "";
    if (!metricKey) {
      const labelLower = indicator.label.toLowerCase();
      if (labelLower.includes("fc") && labelLower.includes("sono")) metricKey = "sleep_bpm";
      else if (labelLower.includes("fc") && labelLower.includes("desp")) metricKey = "waking_bpm";
      else if (labelLower.includes("cardía") || labelLower.includes("fc")) metricKey = "heart_rate";
      else if (labelLower.includes("sono") && labelLower.includes("profundo")) metricKey = "sleep_deep";
      else if (labelLower.includes("eficiência")) metricKey = "sleep_efficiency";
      else if (labelLower.includes("sono") || labelLower.includes("sleep")) metricKey = "sleep_hours";
      else if (labelLower.includes("hrv")) metricKey = "hrv";
      else if (labelLower.includes("passo")) metricKey = "steps";
      else if (labelLower.includes("spo2")) metricKey = "spo2";
      else if (labelLower.includes("resp")) metricKey = "resp_rate";
      else if (labelLower.includes("peso")) metricKey = "weight";
      else if (labelLower.includes("pressão")) metricKey = "blood_pressure";
      else if (labelLower.includes("qualidade")) metricKey = "sleep_quality";
    }

    const filtered = vitals
      .filter(v => v.metric_type === metricKey)
      .slice(0, 20)
      .reverse();

    const explanation = metricExplanations[metricKey];
    return { metricKey, filtered, explanation };
  };

  if (!hasData) return null;

  if (!analyzed) {
    return (
      <Card className="mb-6 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20">
              <Brain className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Análise Inteligente de Saúde</p>
              <p className="text-xs text-muted-foreground">IA analisa seus dados e gera indicadores personalizados</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {savedAnalyses.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
                <History className="h-4 w-4 mr-2" />
                Histórico ({savedAnalyses.length})
              </Button>
            )}
            <Button onClick={analyze} disabled={loading || !selectedPatientId} size="sm">
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
              Analisar com IA
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!analysis) return null;

  const score = analysis.health_score ?? analysis.sleep_score ?? 0;

  return (
    <div className="space-y-4 mb-6">
      {/* Score Card */}
      <Card className="border-primary/20 overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-muted flex items-center justify-center">
                  <span className={`text-2xl font-bold ${getScoreColor(score)}`}>{score}</span>
                </div>
                <Badge className="absolute -bottom-1 -right-1 text-[10px] px-1.5 py-0">
                  {getScoreLabel(score)}
                </Badge>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Brain className="h-4 w-4 text-primary" />
                  Índice de Saúde Geral
                </h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-md leading-relaxed">{analysis.summary}</p>
                {selectedHistoryId && (
                  <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {(() => {
                      const item = savedAnalyses.find(a => a.id === selectedHistoryId);
                      return item ? format(new Date(item.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : "";
                    })()}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {savedAnalyses.length > 0 && (
                <Button variant="ghost" size="icon" onClick={() => setHistoryOpen(true)} title="Histórico de análises">
                  <History className="h-4 w-4" />
                </Button>
              )}
              <Button variant="ghost" size="icon" onClick={analyze} disabled={loading} title="Nova análise">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Clickable Indicators Grid */}
      {analysis.indicators?.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {analysis.indicators.map((ind, i) => {
            const StatusIcon = statusIcons[ind.status] || CheckCircle2;
            return (
              <Card
                key={i}
                className={`border ${statusBg[ind.status]} cursor-pointer hover:ring-1 hover:ring-primary/30 transition-all`}
                onClick={() => setSelectedIndicator(ind)}
              >
                <CardContent className="p-3">
                  <div className="flex items-start gap-2">
                    <StatusIcon className={`h-4 w-4 mt-0.5 shrink-0 ${statusColors[ind.status]}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">{ind.label}</p>
                      <p className={`text-lg font-bold ${statusColors[ind.status]}`}>{ind.value}</p>
                      <p className="text-[10px] text-muted-foreground leading-tight mt-1">{ind.interpretation}</p>
                    </div>
                    <ChevronRight className="h-3 w-3 text-muted-foreground mt-1 shrink-0" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Insights */}
      {analysis.insights?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Insights Personalizados
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {analysis.insights.map((insight, i) => {
              const CategoryIcon = categoryIcons[insight.category] || TrendingUp;
              return (
                <div key={i} className="flex gap-3 p-3 rounded-lg bg-muted/50">
                  <div className="p-1.5 rounded-md bg-primary/10 h-fit">
                    <CategoryIcon className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{insight.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{insight.description}</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {analysis.recommendations?.length > 0 && (
        <Card className="border-accent/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-accent-foreground" />
              Recomendações
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {analysis.recommendations.map((rec, i) => (
                <li key={i} className="flex gap-2 text-xs text-muted-foreground">
                  <span className="text-primary font-bold shrink-0">{i + 1}.</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Indicator Detail Dialog */}
      <Dialog open={!!selectedIndicator} onOpenChange={() => setSelectedIndicator(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              {selectedIndicator && (() => {
                const StatusIcon = statusIcons[selectedIndicator.status] || CheckCircle2;
                return <StatusIcon className={`h-5 w-5 ${statusColors[selectedIndicator.status]}`} />;
              })()}
              {selectedIndicator?.label}
            </DialogTitle>
          </DialogHeader>
          {selectedIndicator && (() => {
            const { metricKey, filtered, explanation } = getMetricData(selectedIndicator);
            const sparkData = filtered.map(v => ({ v: v.value }));

            return (
              <div className="space-y-4">
                <div className={`p-3 rounded-lg border ${statusBg[selectedIndicator.status]}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Valor atual</span>
                    <span className={`text-xl font-bold ${statusColors[selectedIndicator.status]}`}>{selectedIndicator.value}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{selectedIndicator.interpretation}</p>
                </div>

                {sparkData.length >= 2 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">Tendência recente ({sparkData.length} registros)</p>
                    <ResponsiveContainer width="100%" height={80}>
                      <LineChart data={sparkData}>
                        <Line type="monotone" dataKey="v" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "6px",
                            fontSize: "12px",
                            color: "hsl(var(--foreground))",
                          }}
                          formatter={(val: number) => [val, "Valor"]}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {explanation && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-foreground">{explanation.title}</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">{explanation.description}</p>
                    <div className="flex items-center gap-2 p-2 rounded bg-muted/50">
                      <Activity className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="text-xs text-foreground">{explanation.reference}</span>
                    </div>
                  </div>
                )}

                {filtered.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">Dados brutos recentes</p>
                    <div className="max-h-[150px] overflow-y-auto space-y-1">
                      {filtered.map(v => (
                        <div key={v.id} className="flex items-center justify-between text-xs py-1 px-2 rounded bg-muted/30">
                          <span className="text-muted-foreground">
                            {format(new Date(v.recorded_at), "dd/MM HH:mm", { locale: ptBR })}
                          </span>
                          <span className="font-mono font-medium text-foreground">
                            {v.value}{v.value_secondary != null && `/${v.value_secondary}`} {v.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-lg max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Histórico de Análises
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto max-h-[60vh] space-y-2">
            {savedAnalyses.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma análise salva</p>
            ) : (
              savedAnalyses.map(item => {
                const isSelected = item.id === selectedHistoryId;
                const itemScore = item.health_score ?? 0;
                return (
                  <Card
                    key={item.id}
                    className={`cursor-pointer transition-all hover:ring-1 hover:ring-primary/30 ${isSelected ? "border-primary bg-primary/5" : ""}`}
                    onClick={() => loadHistoryItem(item)}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full border-2 border-muted flex items-center justify-center shrink-0">
                            <span className={`text-sm font-bold ${getScoreColor(itemScore)}`}>{itemScore}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {format(new Date(item.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </p>
                            <p className="text-xs text-foreground mt-0.5 truncate">{item.summary || "Análise de sinais vitais"}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">{getScoreLabel(itemScore)}</Badge>
                              {item.provider && <span className="text-[10px] text-muted-foreground">{item.provider}</span>}
                            </div>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="shrink-0 h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={(e) => { e.stopPropagation(); deleteHistoryItem(item.id); }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
