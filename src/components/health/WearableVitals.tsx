import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Plus, Loader2, Trash2, Activity, Heart, Footprints, Moon, Weight, Thermometer, Droplets, TrendingUp, Brain, Timer, Waves, Wind, CalendarX2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import XmlVitalsImporter from "./XmlVitalsImporter";
import VitalsInsights from "./VitalsInsights";
import { format, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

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

const metricTypes = [
  { value: "steps", label: "Passos", unit: "passos", icon: Footprints },
  { value: "heart_rate", label: "Freq. Cardíaca", unit: "bpm", icon: Heart },
  { value: "sleep_hours", label: "Horas de Sono", unit: "h", icon: Moon },
  { value: "sleep_quality", label: "Qualidade Sono", unit: "h", icon: Brain },
  { value: "sleep_deep", label: "Sono Profundo", unit: "h", icon: Moon },
  { value: "sleep_efficiency", label: "Eficiência Sono", unit: "%", icon: Timer },
  { value: "sleep_bpm", label: "FC Sono", unit: "bpm", icon: Heart },
  { value: "waking_bpm", label: "FC Despertar", unit: "bpm", icon: Heart },
  { value: "sleep_awake", label: "Tempo Acordado", unit: "h", icon: Timer },
  { value: "sleep_spo2", label: "SpO2 Sono", unit: "%", icon: Droplets },
  { value: "hrv", label: "HRV", unit: "ms", icon: Waves },
  { value: "resp_rate", label: "Freq. Respiratória", unit: "brpm", icon: Wind },
  { value: "weight", label: "Peso", unit: "kg", icon: Weight },
  { value: "blood_pressure", label: "Pressão Arterial", unit: "mmHg", icon: Activity },
  { value: "spo2", label: "SpO2", unit: "%", icon: Droplets },
  { value: "temperature", label: "Temperatura", unit: "°C", icon: Thermometer },
  { value: "blood_glucose", label: "Glicemia", unit: "mg/dL", icon: TrendingUp },
];

const emptyForm = {
  metric_type: "heart_rate",
  value: "",
  value_secondary: "",
  recorded_at: new Date().toISOString().slice(0, 16),
  notes: "",
};

export default function WearableVitals() {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const [vitals, setVitals] = useState<Vital[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState("heart_rate");
  const [period, setPeriod] = useState("30");
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkDeleteMode, setBulkDeleteMode] = useState<"all" | "period">("all");
  const [deleteFrom, setDeleteFrom] = useState("");
  const [deleteTo, setDeleteTo] = useState("");
  const [deleting, setDeleting] = useState(false);

  const fetchVitals = useCallback(async () => {
    if (!user || !selectedPatientId) return;
    const since = subDays(new Date(), parseInt(period)).toISOString();
    const { data } = await supabase
      .from("wearable_vitals")
      .select("*")
      .eq("user_id", user.id)
      .eq("patient_id", selectedPatientId)
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: false });
    setVitals((data as Vital[]) || []);
    setLoading(false);
  }, [user, selectedPatientId, period]);

  useEffect(() => { fetchVitals(); }, [fetchVitals]);

  const getMetricConfig = (type: string) => metricTypes.find(m => m.value === type) || metricTypes[0];

  const handleSave = async () => {
    if (!user || !selectedPatientId) return;
    const metric = getMetricConfig(form.metric_type);
    const val = parseFloat(form.value);
    if (isNaN(val)) { toast({ title: "Valor inválido", variant: "destructive" }); return; }

    setSaving(true);
    const payload: any = {
      user_id: user.id,
      patient_id: selectedPatientId,
      metric_type: form.metric_type,
      value: val,
      unit: metric.unit,
      recorded_at: new Date(form.recorded_at).toISOString(),
      source: "manual",
      notes: form.notes,
    };
    if (form.metric_type === "blood_pressure" && form.value_secondary) {
      payload.value_secondary = parseFloat(form.value_secondary);
    }

    const { error } = await supabase.from("wearable_vitals").insert(payload);
    setSaving(false);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Registro salvo!" });
      setDialogOpen(false);
      setForm(emptyForm);
      fetchVitals();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("wearable_vitals").delete().eq("id", id);
    if (error) toast({ title: "Erro", description: error.message, variant: "destructive" });
    else { toast({ title: "Removido" }); fetchVitals(); }
  };

  const handleBulkDelete = async () => {
    if (!user || !selectedPatientId) return;
    setDeleting(true);
    let query = supabase
      .from("wearable_vitals")
      .delete()
      .eq("user_id", user.id)
      .eq("patient_id", selectedPatientId);

    if (bulkDeleteMode === "period") {
      if (deleteFrom) query = query.gte("recorded_at", new Date(deleteFrom).toISOString());
      if (deleteTo) query = query.lte("recorded_at", new Date(deleteTo + "T23:59:59").toISOString());
    }

    const { error } = await query;
    setDeleting(false);
    if (error) {
      toast({ title: "Erro ao excluir", description: error.message, variant: "destructive" });
    } else {
      toast({ title: bulkDeleteMode === "all" ? "Todos os dados removidos" : "Dados do período removidos" });
      setBulkDeleteOpen(false);
      fetchVitals();
    }
  };

  const chartData = vitals
    .filter(v => v.metric_type === selectedMetric)
    .reverse()
    .map(v => ({
      date: format(new Date(v.recorded_at), "dd/MM", { locale: ptBR }),
      value: v.value,
      secondary: v.value_secondary,
    }));

  const selectedMetricConfig = getMetricConfig(selectedMetric);
  const SelectedIcon = selectedMetricConfig.icon;

  // Latest values per metric
  const latestByMetric = metricTypes.map(m => {
    const latest = vitals.find(v => v.metric_type === m.value);
    return { ...m, latest };
  }).filter(m => m.latest);

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Sinais Vitais & Wearables</h1>
          <p className="text-muted-foreground text-sm">Registre e acompanhe seus dados de saúde</p>
        </div>
        <div className="flex items-center gap-2">
          <XmlVitalsImporter onImportComplete={fetchVitals} />
          {vitals.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => { setBulkDeleteMode("all"); setBulkDeleteOpen(true); }} className="text-destructive border-destructive/30 hover:bg-destructive/10">
              <CalendarX2 className="h-4 w-4 mr-2" /> Excluir Dados
            </Button>
          )}
          <Button onClick={() => setDialogOpen(true)} disabled={!selectedPatientId}>
            <Plus className="h-4 w-4 mr-2" /> Novo Registro
          </Button>
        </div>
      </div>

      {/* Quick stats cards */}
      <VitalsInsights hasData={vitals.length > 0} />

      {latestByMetric.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {latestByMetric.slice(0, 8).map(m => {
            const Icon = m.icon;
            const isSelected = selectedMetric === m.value;
            return (
              <Card
                key={m.value}
                className={`cursor-pointer transition-colors ${isSelected ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}
                onClick={() => setSelectedMetric(m.value)}
              >
                <CardContent className="p-3 flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${isSelected ? "bg-primary/20" : "bg-muted"}`}>
                    <Icon className={`h-4 w-4 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-lg font-bold text-foreground">
                      {m.latest!.value}
                      {m.latest!.value_secondary != null && `/${m.latest!.value_secondary}`}
                      <span className="text-xs font-normal text-muted-foreground ml-1">{m.unit}</span>
                    </p>
                    <p className="text-[10px] text-muted-foreground truncate">{m.label}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Chart */}
      {chartData.length > 1 && (
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <SelectedIcon className="h-4 w-4 text-primary" />
                {selectedMetricConfig.label}
              </CardTitle>
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 dias</SelectItem>
                  <SelectItem value="30">30 dias</SelectItem>
                  <SelectItem value="90">90 dias</SelectItem>
                  <SelectItem value="365">1 ano</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" className="text-[10px]" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                <YAxis className="text-[10px]" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    color: "hsl(var(--foreground))",
                  }}
                />
                <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} name={selectedMetricConfig.label} />
                {selectedMetric === "blood_pressure" && (
                  <Line type="monotone" dataKey="secondary" stroke="hsl(var(--destructive))" strokeWidth={2} dot={{ r: 3 }} name="Diastólica" />
                )}
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* History */}
      {vitals.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Activity className="h-10 w-10 mb-3 opacity-40" />
          <p className="font-medium">Nenhum registro de saúde</p>
          <p className="text-sm">Comece registrando seus sinais vitais</p>
        </CardContent></Card>
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Histórico Recente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {vitals.slice(0, 20).map(v => {
                const mc = getMetricConfig(v.metric_type);
                const Icon = mc.icon;
                return (
                  <div key={v.id} className="flex items-center justify-between py-2 px-3 rounded-md bg-muted/50">
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground">{mc.label}</span>
                          <span className="font-mono text-sm text-foreground">
                            {v.value}{v.value_secondary != null && `/${v.value_secondary}`} {mc.unit}
                          </span>
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          {format(new Date(v.recorded_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          {v.notes && ` — ${v.notes}`}
                        </span>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => handleDelete(v.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo Registro de Saúde</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tipo de Medição</Label>
              <Select value={form.metric_type} onValueChange={v => setForm(f => ({ ...f, metric_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {metricTypes.map(m => (
                    <SelectItem key={m.value} value={m.value}>{m.label} ({m.unit})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{form.metric_type === "blood_pressure" ? "Sistólica" : "Valor"}</Label>
                <Input
                  type="number"
                  step="any"
                  value={form.value}
                  onChange={e => setForm(f => ({ ...f, value: e.target.value }))}
                  placeholder={getMetricConfig(form.metric_type).unit}
                />
              </div>
              {form.metric_type === "blood_pressure" && (
                <div>
                  <Label>Diastólica</Label>
                  <Input
                    type="number"
                    value={form.value_secondary}
                    onChange={e => setForm(f => ({ ...f, value_secondary: e.target.value }))}
                    placeholder="mmHg"
                  />
                </div>
              )}
              <div className={form.metric_type === "blood_pressure" ? "col-span-2" : ""}>
                <Label>Data/Hora</Label>
                <Input
                  type="datetime-local"
                  value={form.recorded_at}
                  onChange={e => setForm(f => ({ ...f, recorded_at: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label>Observações (opcional)</Label>
              <Input
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Ex: após exercício, em jejum..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Dialog */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir dados de sinais vitais</AlertDialogTitle>
            <AlertDialogDescription>
              Escolha como deseja excluir os dados. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <Button
                variant={bulkDeleteMode === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setBulkDeleteMode("all")}
              >
                Todos os dados
              </Button>
              <Button
                variant={bulkDeleteMode === "period" ? "default" : "outline"}
                size="sm"
                onClick={() => setBulkDeleteMode("period")}
              >
                Por período
              </Button>
            </div>
            {bulkDeleteMode === "period" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>De</Label>
                  <Input type="date" value={deleteFrom} onChange={e => setDeleteFrom(e.target.value)} />
                </div>
                <div>
                  <Label>Até</Label>
                  <Input type="date" value={deleteTo} onChange={e => setDeleteTo(e.target.value)} />
                </div>
              </div>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDelete}
              disabled={deleting || (bulkDeleteMode === "period" && !deleteFrom && !deleteTo)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
