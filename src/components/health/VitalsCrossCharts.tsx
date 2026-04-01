import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Heart, Moon, Footprints, Activity } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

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

interface Props {
  vitals: Vital[];
}

function aggregateByDate(vitals: Vital[], metrics: string[]) {
  const dayMap: Record<string, Record<string, { sum: number; count: number }>> = {};

  vitals.forEach(v => {
    if (!metrics.includes(v.metric_type)) return;
    const day = v.recorded_at.slice(0, 10);
    if (!dayMap[day]) dayMap[day] = {};
    if (!dayMap[day][v.metric_type]) dayMap[day][v.metric_type] = { sum: 0, count: 0 };
    dayMap[day][v.metric_type].sum += v.value;
    dayMap[day][v.metric_type].count += 1;
  });

  return Object.entries(dayMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, metrics_data]) => {
      const row: Record<string, any> = {
        date: format(new Date(day + "T12:00:00"), "dd/MM", { locale: ptBR }),
      };
      Object.entries(metrics_data).forEach(([metric, { sum, count }]) => {
        row[metric] = Math.round((sum / count) * 10) / 10;
      });
      return row;
    });
}

const tooltipStyle = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  color: "hsl(var(--foreground))",
  fontSize: "12px",
};

interface LineConfig {
  key: string;
  name: string;
  color: string;
  yAxisId: string;
  type?: "bar";
}

interface ChartConfig {
  title: string;
  icon: typeof Heart;
  metrics: string[];
  lines: LineConfig[];
  leftLabel: string;
  rightLabel: string;
}

const chartConfigs: ChartConfig[] = [
  {
    title: "Sono vs Frequência Cardíaca",
    icon: Moon,
    metrics: ["sleep_hours", "sleep_bpm", "waking_bpm"],
    lines: [
      { key: "sleep_hours", name: "Sono (h)", color: "hsl(var(--primary))", yAxisId: "left" },
      { key: "sleep_bpm", name: "FC Sono (bpm)", color: "#f59e0b", yAxisId: "right" },
      { key: "waking_bpm", name: "FC Despertar (bpm)", color: "#ef4444", yAxisId: "right" },
    ],
    leftLabel: "Horas",
    rightLabel: "BPM",
  },
  {
    title: "Atividade vs Recuperação",
    icon: Footprints,
    metrics: ["steps", "hrv"],
    lines: [
      { key: "steps", name: "Passos", color: "#10b981", yAxisId: "left", type: "bar" as const },
      { key: "hrv", name: "HRV (ms)", color: "hsl(var(--primary))", yAxisId: "right" },
    ],
    leftLabel: "Passos",
    rightLabel: "HRV (ms)",
  },
  {
    title: "Qualidade do Sono",
    icon: Moon,
    metrics: ["sleep_deep", "sleep_efficiency", "sleep_quality"],
    lines: [
      { key: "sleep_deep", name: "Sono Profundo (h)", color: "#6366f1", yAxisId: "left" },
      { key: "sleep_quality", name: "Qualidade (h)", color: "#8b5cf6", yAxisId: "left" },
      { key: "sleep_efficiency", name: "Eficiência (%)", color: "#10b981", yAxisId: "right" },
    ],
    leftLabel: "Horas",
    rightLabel: "%",
  },
  {
    title: "Sinais Cardiovasculares",
    icon: Heart,
    metrics: ["heart_rate", "spo2", "resp_rate"],
    lines: [
      { key: "heart_rate", name: "FC (bpm)", color: "#ef4444", yAxisId: "left" },
      { key: "resp_rate", name: "Resp (brpm)", color: "#f59e0b", yAxisId: "left" },
      { key: "spo2", name: "SpO2 (%)", color: "#10b981", yAxisId: "right" },
    ],
    leftLabel: "BPM",
    rightLabel: "%",
  },
];

export default function VitalsCrossCharts({ vitals }: Props) {
  const chartsWithData = useMemo(() => {
    return chartConfigs
      .map(config => {
        const data = aggregateByDate(vitals, config.metrics);
        // Filter lines to only those that have actual data
        const linesWithData = config.lines.filter(line =>
          data.some(d => d[line.key] !== undefined)
        );
        const hasAnyData = linesWithData.length > 0;
        return { ...config, data, lines: linesWithData, hasAnyData };
      })
      .filter(c => c.hasAnyData && c.data.length >= 2);
  }, [vitals]);

  if (chartsWithData.length === 0) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
      {chartsWithData.map((config) => {
        const Icon = config.icon;
        return (
          <Card key={config.title}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Icon className="h-4 w-4 text-primary" />
                {config.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <ComposedChart data={config.data}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} interval={config.data.length > 15 ? Math.floor(config.data.length / 12) : 0} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                    width={40}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  {config.lines.map((line) =>
                    line.type === "bar" ? (
                      <Bar
                        key={line.key}
                        dataKey={line.key}
                        name={line.name}
                        fill={line.color}
                        yAxisId={line.yAxisId}
                        opacity={0.6}
                        barSize={12}
                      />
                    ) : (
                      <Line
                        key={line.key}
                        type="monotone"
                        dataKey={line.key}
                        name={line.name}
                        stroke={line.color}
                        strokeWidth={2}
                        dot={{ r: 2 }}
                        yAxisId={line.yAxisId}
                        connectNulls
                      />
                    )
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
