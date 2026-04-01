import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Calendar, Trash2 } from "lucide-react";
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, addMonths, subMonths, isSameMonth, isSameDay } from "date-fns";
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

const metricColors: Record<string, string> = {
  heart_rate: "bg-red-400",
  steps: "bg-green-400",
  sleep_hours: "bg-indigo-400",
  sleep_bpm: "bg-amber-400",
  hrv: "bg-cyan-400",
  spo2: "bg-teal-400",
  weight: "bg-orange-400",
  blood_pressure: "bg-pink-400",
  temperature: "bg-yellow-400",
  blood_glucose: "bg-purple-400",
  sleep_quality: "bg-violet-400",
  sleep_deep: "bg-blue-400",
  sleep_efficiency: "bg-emerald-400",
  waking_bpm: "bg-rose-400",
  resp_rate: "bg-sky-400",
  sleep_awake: "bg-slate-400",
  sleep_spo2: "bg-lime-400",
};

const metricLabels: Record<string, string> = {
  heart_rate: "FC",
  steps: "Passos",
  sleep_hours: "Sono",
  sleep_bpm: "FC Sono",
  hrv: "HRV",
  spo2: "SpO2",
  weight: "Peso",
  blood_pressure: "PA",
  temperature: "Temp",
  blood_glucose: "Glicemia",
  sleep_quality: "Qual. Sono",
  sleep_deep: "S. Profundo",
  sleep_efficiency: "Efic. Sono",
  waking_bpm: "FC Desp.",
  resp_rate: "Resp",
  sleep_awake: "Acordado",
  sleep_spo2: "SpO2 Sono",
};

interface Props {
  vitals: Vital[];
  onDelete?: (id: string) => void;
}

export default function VitalsCalendar({ vitals, onDelete }: Props) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const vitalsByDay = useMemo(() => {
    const map: Record<string, Vital[]> = {};
    vitals.forEach(v => {
      const day = v.recorded_at.slice(0, 10);
      if (!map[day]) map[day] = [];
      map[day].push(v);
    });
    return map;
  }, [vitals]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

  useEffect(() => {
    if (vitals.length === 0) {
      setSelectedDate(null);
      return;
    }

    const latestVitalDate = new Date(vitals[0].recorded_at);
    setCurrentMonth(startOfMonth(latestVitalDate));

    if (!selectedDate) {
      setSelectedDate(latestVitalDate);
    }
  }, [vitals, selectedDate]);

  const days: Date[] = [];
  let day = calStart;
  while (day <= calEnd) {
    days.push(day);
    day = addDays(day, 1);
  }

  const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  const selectedDayKey = selectedDate ? format(selectedDate, "yyyy-MM-dd") : null;
  const selectedVitals = selectedDayKey ? (vitalsByDay[selectedDayKey] || []) : [];
  const latestMonthKey = vitals.length > 0 ? format(new Date(vitals[0].recorded_at), "yyyy-MM") : null;

  // Get unique metrics for a day
  const getDayMetrics = (d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    const dayVitals = vitalsByDay[key];
    if (!dayVitals) return [];
    const unique = new Set(dayVitals.map(v => v.metric_type));
    return Array.from(unique).slice(0, 4);
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            Calendário de Registros
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCurrentMonth(m => subMonths(m, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium min-w-[120px] text-center capitalize">
              {format(currentMonth, "MMMM yyyy", { locale: ptBR })}
            </span>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCurrentMonth(m => addMonths(m, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {weekdays.map(w => (
            <div key={w} className="text-center text-[10px] font-medium text-muted-foreground py-1">
              {w}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-1">
          {days.map((d, i) => {
            const isCurrentMonth = isSameMonth(d, currentMonth);
            const isSelected = selectedDate ? isSameDay(d, selectedDate) : false;
            const dayMetrics = getDayMetrics(d);
            const hasData = dayMetrics.length > 0;
            const dayKey = format(d, "yyyy-MM-dd");
            const count = vitalsByDay[dayKey]?.length || 0;
            const isLatestMonth = latestMonthKey === format(d, "yyyy-MM");

            return (
              <button
                key={i}
                onClick={() => hasData ? setSelectedDate(isSelected ? null : d) : undefined}
                type="button"
                aria-pressed={isSelected}
                title={hasData ? `Ver ${count} registro${count > 1 ? "s" : ""} de ${format(d, "dd/MM/yyyy")}` : `Sem registros em ${format(d, "dd/MM/yyyy")}`}
                className={`
                  relative min-h-[48px] p-1 rounded-md text-xs transition-colors border
                  ${!isCurrentMonth ? "opacity-30" : ""}
                  ${isSelected ? "bg-primary/15 ring-1 ring-primary border-primary/40" : hasData ? "bg-muted/50 hover:bg-muted cursor-pointer border-border hover:border-primary/30" : "border-transparent"}
                  ${hasData && isLatestMonth ? "shadow-sm" : ""}
                `}
              >
                <span className={`block text-[11px] ${isSelected ? "font-bold text-primary" : "text-muted-foreground"}`}>
                  {format(d, "d")}
                </span>
                {hasData && (
                  <div className="flex flex-wrap gap-[2px] mt-0.5">
                    {dayMetrics.map(m => (
                      <span key={m} className={`w-[6px] h-[6px] rounded-full ${metricColors[m] || "bg-muted-foreground"}`} />
                    ))}
                    {count > 4 && (
                      <span className="text-[8px] text-muted-foreground">+{count - 4}</span>
                    )}
                  </div>
                )}
                {hasData && !isSelected && (
                  <span className="absolute bottom-1 right-1 text-[8px] text-primary font-medium">ver</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected day detail */}
        {selectedDate && selectedVitals.length > 0 && (
          <div className="mt-4 border-t pt-3">
            <h4 className="text-sm font-medium text-foreground mb-2">
              {format(selectedDate, "dd 'de' MMMM, yyyy", { locale: ptBR })}
              <span className="text-muted-foreground font-normal ml-2">({selectedVitals.length} registros)</span>
            </h4>
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
              {selectedVitals.map(v => (
                <div key={v.id} className="flex items-center justify-between py-1.5 px-2 rounded bg-muted/50 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${metricColors[v.metric_type] || "bg-muted-foreground"}`} />
                    <span className="text-muted-foreground">{metricLabels[v.metric_type] || v.metric_type}</span>
                    <span className="font-mono font-medium text-foreground">
                      {v.value}{v.value_secondary != null && `/${v.value_secondary}`} {v.unit}
                    </span>
                    <span className="text-muted-foreground">
                      {format(new Date(v.recorded_at), "HH:mm")}
                    </span>
                  </div>
                  {onDelete && (
                    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => onDelete(v.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
