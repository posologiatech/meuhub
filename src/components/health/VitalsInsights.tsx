import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Brain, Loader2, Moon, Heart, Activity, Sparkles, TrendingUp, AlertTriangle, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface Indicator {
  label: string;
  value: string;
  status: "good" | "warning" | "critical";
  interpretation: string;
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

export default function VitalsInsights({ hasData }: { hasData: boolean }) {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const [analysis, setAnalysis] = useState<VitalsAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);

  const analyze = async () => {
    if (!user || !selectedPatientId) return;
    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke("analyze-vitals", {
        body: { patient_id: selectedPatientId },
      });

      if (error) throw error;

      if (data?.insights) {
        setAnalysis(data.insights);
        setAnalyzed(true);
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
          <Button onClick={analyze} disabled={loading || !selectedPatientId} size="sm">
            {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
            Analisar com IA
          </Button>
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
                  <span className={`text-2xl font-bold ${getScoreColor(score)}`}>
                    {score}
                  </span>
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
                <p className="text-xs text-muted-foreground mt-1 max-w-md leading-relaxed">
                  {analysis.summary}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={analyze} disabled={loading} className="shrink-0">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </Card>

      {/* Indicators Grid */}
      {analysis.indicators?.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {analysis.indicators.map((ind, i) => {
            const StatusIcon = statusIcons[ind.status] || CheckCircle2;
            return (
              <Card key={i} className={`border ${statusBg[ind.status]}`}>
                <CardContent className="p-3">
                  <div className="flex items-start gap-2">
                    <StatusIcon className={`h-4 w-4 mt-0.5 shrink-0 ${statusColors[ind.status]}`} />
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{ind.label}</p>
                      <p className={`text-lg font-bold ${statusColors[ind.status]}`}>{ind.value}</p>
                      <p className="text-[10px] text-muted-foreground leading-tight mt-1">{ind.interpretation}</p>
                    </div>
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
    </div>
  );
}