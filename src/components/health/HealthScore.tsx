import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import {
  Heart, Brain, Droplets, Beaker, Dna, Zap, Shield, Apple,
  RefreshCw, Loader2, TrendingUp, TrendingDown, Minus, ChevronDown, ChevronUp
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ReferenceArea
} from "recharts";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface ScoreData {
  overall_score: number;
  overall_justification: string;
  cardiovascular: number | null;
  cardiovascular_detail: string | null;
  metabolic: number | null;
  metabolic_detail: string | null;
  renal: number | null;
  renal_detail: string | null;
  hepatic: number | null;
  hepatic_detail: string | null;
  hematologic: number | null;
  hematologic_detail: string | null;
  hormonal: number | null;
  hormonal_detail: string | null;
  immunologic: number | null;
  immunologic_detail: string | null;
  nutritional: number | null;
  nutritional_detail: string | null;
  history: {
    overall_score: number;
    cardiovascular: number | null;
    metabolic: number | null;
    renal: number | null;
    hepatic: number | null;
    hematologic: number | null;
    hormonal: number | null;
    immunologic: number | null;
    nutritional: number | null;
    calculated_at: string;
  }[];
}

const categories = [
  { key: "cardiovascular", label: "Cardiovascular", icon: Heart, color: "#ef4444" },
  { key: "metabolic", label: "Metabólico", icon: Zap, color: "#f59e0b" },
  { key: "renal", label: "Renal", icon: Droplets, color: "#3b82f6" },
  { key: "hepatic", label: "Hepático", icon: Beaker, color: "#22c55e" },
  { key: "hematologic", label: "Hematológico", icon: Dna, color: "#a855f7" },
  { key: "hormonal", label: "Hormonal", icon: Brain, color: "#ec4899" },
  { key: "immunologic", label: "Imunológico", icon: Shield, color: "#06b6d4" },
  { key: "nutritional", label: "Nutricional", icon: Apple, color: "#84cc16" },
] as const;

function getScoreColor(score: number): string {
  if (score >= 90) return "text-emerald-500";
  if (score >= 75) return "text-primary";
  if (score >= 60) return "text-yellow-500";
  if (score >= 40) return "text-orange-500";
  return "text-destructive";
}

function getScoreLabel(score: number): string {
  if (score >= 90) return "Excelente";
  if (score >= 75) return "Bom";
  if (score >= 60) return "Atenção";
  if (score >= 40) return "Preocupante";
  return "Crítico";
}

function getScoreBg(score: number): string {
  if (score >= 90) return "bg-emerald-500";
  if (score >= 75) return "bg-primary";
  if (score >= 60) return "bg-yellow-500";
  if (score >= 40) return "bg-orange-500";
  return "bg-destructive";
}

// Circular gauge component
function ScoreGauge({ score, size = 160 }: { score: number; size?: number }) {
  const radius = (size - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  const strokeWidth = 10;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="hsl(var(--muted))" strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={circumference - progress}
          strokeLinecap="round"
          className={cn("transition-all duration-1000", getScoreColor(score))}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={cn("text-4xl font-bold", getScoreColor(score))}>{score}</span>
        <span className="text-xs text-muted-foreground">{getScoreLabel(score)}</span>
      </div>
    </div>
  );
}

export default function HealthScore() {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const [data, setData] = useState<ScoreData | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedCat, setExpandedCat] = useState<string | null>(null);
  const [showChart, setShowChart] = useState(false);

  const fetchScore = useCallback(async () => {
    if (!user || !selectedPatientId) return;
    setLoading(true);
    try {
      const { data: result, error } = await supabase.functions.invoke("calculate-health-score", {
        body: { patient_id: selectedPatientId },
      });
      if (error) throw error;
      setData(result as ScoreData);
    } catch (e: any) {
      console.error("Health score error:", e);
      toast({ title: "Erro ao calcular Health Score", description: e?.message, variant: "destructive" });
    }
    setLoading(false);
  }, [user, selectedPatientId]);

  // Load history on mount without recalculating
  useEffect(() => {
    if (!user || !selectedPatientId) return;
    const loadHistory = async () => {
      const { data: history } = await supabase
        .from("health_scores" as any)
        .select("*")
        .eq("patient_id", selectedPatientId)
        .eq("user_id", user.id)
        .order("calculated_at", { ascending: false })
        .limit(1);
      
      if (history && history.length > 0) {
        const latest = history[0] as any;
        // Load full history
        const { data: fullHistory } = await supabase
          .from("health_scores" as any)
          .select("overall_score, cardiovascular, metabolic, renal, hepatic, hematologic, hormonal, immunologic, nutritional, calculated_at")
          .eq("patient_id", selectedPatientId)
          .eq("user_id", user.id)
          .order("calculated_at", { ascending: true })
          .limit(20);

        setData({
          overall_score: latest.overall_score,
          overall_justification: latest.details?.overall_justification || "",
          cardiovascular: latest.cardiovascular,
          cardiovascular_detail: latest.details?.cardiovascular_detail || null,
          metabolic: latest.metabolic,
          metabolic_detail: latest.details?.metabolic_detail || null,
          renal: latest.renal,
          renal_detail: latest.details?.renal_detail || null,
          hepatic: latest.hepatic,
          hepatic_detail: latest.details?.hepatic_detail || null,
          hematologic: latest.hematologic,
          hematologic_detail: latest.details?.hematologic_detail || null,
          hormonal: latest.hormonal,
          hormonal_detail: latest.details?.hormonal_detail || null,
          immunologic: latest.immunologic,
          immunologic_detail: latest.details?.immunologic_detail || null,
          nutritional: latest.nutritional,
          nutritional_detail: latest.details?.nutritional_detail || null,
          history: (fullHistory as any[]) || [],
        });
      }
    };
    loadHistory();
  }, [user, selectedPatientId]);

  const availableCategories = categories.filter(c => {
    const val = data?.[c.key as keyof ScoreData];
    return val !== null && val !== undefined && typeof val === "number";
  });

  const chartData = data?.history?.map(h => ({
    date: format(new Date(h.calculated_at), "dd/MM", { locale: ptBR }),
    "Score Geral": h.overall_score,
    ...Object.fromEntries(
      categories
        .filter(c => h[c.key as keyof typeof h] !== null)
        .map(c => [c.label, h[c.key as keyof typeof h]])
    ),
  })) || [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Heart className="h-4 w-4 text-primary" />
            Health Score
          </CardTitle>
          <Button variant="outline" size="sm" onClick={fetchScore} disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            <span className="ml-1.5 text-xs">{data ? "Recalcular" : "Calcular"}</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading && !data ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Calculando Health Score com IA...</p>
          </div>
        ) : data ? (
          <div className="space-y-5">
            {/* Main gauge */}
            <div className="flex flex-col items-center gap-3">
              <ScoreGauge score={data.overall_score} />
              <p className="text-xs text-muted-foreground text-center max-w-md">
                {data.overall_justification}
              </p>
            </div>

            {/* Category breakdown */}
            {availableCategories.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {availableCategories.map(cat => {
                  const score = data[cat.key as keyof ScoreData] as number;
                  const detail = data[`${cat.key}_detail` as keyof ScoreData] as string | null;
                  const Icon = cat.icon;
                  const isExpanded = expandedCat === cat.key;
                  const prevScore = data.history && data.history.length >= 2
                    ? (data.history[data.history.length - 2] as any)?.[cat.key]
                    : null;
                  const trend = prevScore !== null && prevScore !== undefined
                    ? score > prevScore ? "up" : score < prevScore ? "down" : "stable"
                    : null;

                  return (
                    <div
                      key={cat.key}
                      className={cn(
                        "rounded-lg border p-3 cursor-pointer transition-all hover:shadow-sm",
                        isExpanded && "col-span-2 sm:col-span-4"
                      )}
                      onClick={() => setExpandedCat(isExpanded ? null : cat.key)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4" style={{ color: cat.color }} />
                          <span className="text-xs font-medium text-foreground">{cat.label}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className={cn("text-sm font-bold", getScoreColor(score))}>{score}</span>
                          {trend === "up" && <TrendingUp className="h-3 w-3 text-emerald-500" />}
                          {trend === "down" && <TrendingDown className="h-3 w-3 text-destructive" />}
                          {trend === "stable" && <Minus className="h-3 w-3 text-muted-foreground" />}
                        </div>
                      </div>
                      {/* Mini bar */}
                      <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={cn("h-full rounded-full transition-all duration-700", getScoreBg(score))}
                          style={{ width: `${score}%` }}
                        />
                      </div>
                      {isExpanded && detail && (
                        <p className="mt-3 text-xs text-muted-foreground leading-relaxed">{detail}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* History chart toggle */}
            {chartData.length >= 2 && (
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-xs"
                  onClick={(e) => { e.stopPropagation(); setShowChart(!showChart); }}
                >
                  {showChart ? <ChevronUp className="h-3.5 w-3.5 mr-1" /> : <ChevronDown className="h-3.5 w-3.5 mr-1" />}
                  Evolução Temporal ({chartData.length} avaliações)
                </Button>
                {showChart && (
                  <div className="mt-3 h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--popover))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px",
                            fontSize: 11,
                          }}
                        />
                        <ReferenceArea y1={75} y2={100} fill="hsl(142, 76%, 36%)" fillOpacity={0.05} />
                        <ReferenceArea y1={40} y2={75} fill="hsl(48, 96%, 53%)" fillOpacity={0.05} />
                        <ReferenceArea y1={0} y2={40} fill="hsl(0, 84%, 60%)" fillOpacity={0.05} />
                        <Line type="monotone" dataKey="Score Geral" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3 }} />
                        {availableCategories.map(cat => (
                          <Line
                            key={cat.key}
                            type="monotone"
                            dataKey={cat.label}
                            stroke={cat.color}
                            strokeWidth={1.5}
                            dot={{ r: 2 }}
                            strokeDasharray="4 2"
                          />
                        ))}
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <Heart className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              Clique em "Calcular" para gerar o Health Score do paciente com base nos dados disponíveis.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
