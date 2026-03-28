import { useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Upload, Loader2, FileUp, CheckCircle2, AlertTriangle } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

interface ParsedVital {
  metric_type: string;
  value: number;
  value_secondary?: number | null;
  unit: string;
  recorded_at: string;
  source: string;
}

// Maps common XML type identifiers to our metric types
const typeMapping: Record<string, { metric_type: string; unit: string }> = {
  // Apple Health
  "HKQuantityTypeIdentifierHeartRate": { metric_type: "heart_rate", unit: "bpm" },
  "HKQuantityTypeIdentifierStepCount": { metric_type: "steps", unit: "passos" },
  "HKQuantityTypeIdentifierBodyMass": { metric_type: "weight", unit: "kg" },
  "HKQuantityTypeIdentifierBodyTemperature": { metric_type: "temperature", unit: "°C" },
  "HKQuantityTypeIdentifierOxygenSaturation": { metric_type: "spo2", unit: "%" },
  "HKQuantityTypeIdentifierBloodGlucose": { metric_type: "blood_glucose", unit: "mg/dL" },
  "HKQuantityTypeIdentifierBloodPressureSystolic": { metric_type: "blood_pressure", unit: "mmHg" },
  "HKQuantityTypeIdentifierBloodPressureDiastolic": { metric_type: "blood_pressure_diastolic", unit: "mmHg" },
  "HKCategoryTypeIdentifierSleepAnalysis": { metric_type: "sleep_hours", unit: "h" },
  // Google Fit / generic
  "heart_rate": { metric_type: "heart_rate", unit: "bpm" },
  "steps": { metric_type: "steps", unit: "passos" },
  "weight": { metric_type: "weight", unit: "kg" },
  "body_temperature": { metric_type: "temperature", unit: "°C" },
  "oxygen_saturation": { metric_type: "spo2", unit: "%" },
  "blood_glucose": { metric_type: "blood_glucose", unit: "mg/dL" },
  "blood_pressure": { metric_type: "blood_pressure", unit: "mmHg" },
  "sleep": { metric_type: "sleep_hours", unit: "h" },
  // Samsung Health
  "com.samsung.health.heart_rate": { metric_type: "heart_rate", unit: "bpm" },
  "com.samsung.health.step_count": { metric_type: "steps", unit: "passos" },
  "com.samsung.health.weight": { metric_type: "weight", unit: "kg" },
  "com.samsung.health.blood_glucose": { metric_type: "blood_glucose", unit: "mg/dL" },
  "com.samsung.health.blood_pressure": { metric_type: "blood_pressure", unit: "mmHg" },
  "com.samsung.health.oxygen_saturation": { metric_type: "spo2", unit: "%" },
  "com.samsung.health.body_temperature": { metric_type: "temperature", unit: "°C" },
  "com.samsung.health.sleep": { metric_type: "sleep_hours", unit: "h" },
};

const metricLabels: Record<string, string> = {
  heart_rate: "Freq. Cardíaca",
  steps: "Passos",
  weight: "Peso",
  temperature: "Temperatura",
  spo2: "SpO2",
  blood_glucose: "Glicemia",
  blood_pressure: "Pressão Arterial",
  sleep_hours: "Horas de Sono",
};

function parseAppleHealthXml(doc: Document): ParsedVital[] {
  const records = doc.querySelectorAll("Record");
  const vitals: ParsedVital[] = [];
  const bpMap = new Map<string, { systolic?: number; diastolic?: number; date: string; source: string }>();

  records.forEach((rec) => {
    const type = rec.getAttribute("type") || "";
    const mapping = typeMapping[type];
    if (!mapping) return;

    const value = parseFloat(rec.getAttribute("value") || "");
    if (isNaN(value)) return;

    const dateStr = rec.getAttribute("startDate") || rec.getAttribute("creationDate") || "";
    const source = rec.getAttribute("sourceName") || "Apple Health";
    const recorded_at = dateStr ? new Date(dateStr).toISOString() : new Date().toISOString();

    if (type === "HKQuantityTypeIdentifierBloodPressureSystolic") {
      const key = recorded_at.slice(0, 16);
      const entry = bpMap.get(key) || { date: recorded_at, source };
      entry.systolic = value;
      bpMap.set(key, entry);
      return;
    }
    if (type === "HKQuantityTypeIdentifierBloodPressureDiastolic") {
      const key = recorded_at.slice(0, 16);
      const entry = bpMap.get(key) || { date: recorded_at, source };
      entry.diastolic = value;
      bpMap.set(key, entry);
      return;
    }

    // SpO2 in Apple Health comes as 0-1, convert to percentage
    const finalValue = type === "HKQuantityTypeIdentifierOxygenSaturation" ? value * 100 : value;

    vitals.push({
      metric_type: mapping.metric_type,
      value: finalValue,
      unit: mapping.unit,
      recorded_at,
      source,
    });
  });

  // Merge blood pressure pairs
  bpMap.forEach((entry) => {
    if (entry.systolic != null) {
      vitals.push({
        metric_type: "blood_pressure",
        value: entry.systolic,
        value_secondary: entry.diastolic ?? null,
        unit: "mmHg",
        recorded_at: entry.date,
        source: entry.source,
      });
    }
  });

  return vitals;
}

function parseGenericXml(doc: Document): ParsedVital[] {
  const vitals: ParsedVital[] = [];

  // Try common patterns: <record>, <entry>, <measurement>, <vital>, <data>
  const tags = ["record", "entry", "measurement", "vital", "data", "Record", "Entry", "Measurement"];
  let elements: NodeListOf<Element> | null = null;

  for (const tag of tags) {
    const found = doc.querySelectorAll(tag);
    if (found.length > 0) {
      elements = found;
      break;
    }
  }

  if (!elements) return vitals;

  elements.forEach((el) => {
    const type = el.getAttribute("type") || el.getAttribute("metric_type") || el.getAttribute("name") || el.tagName;
    const mapping = typeMapping[type] || typeMapping[type.toLowerCase()];
    if (!mapping) return;

    const value = parseFloat(el.getAttribute("value") || el.textContent || "");
    if (isNaN(value)) return;

    const dateStr = el.getAttribute("date") || el.getAttribute("startDate") || el.getAttribute("recorded_at") || el.getAttribute("timestamp") || "";
    const source = el.getAttribute("source") || el.getAttribute("sourceName") || "XML Import";
    const recorded_at = dateStr ? new Date(dateStr).toISOString() : new Date().toISOString();

    const secondaryVal = el.getAttribute("value_secondary") || el.getAttribute("diastolic");

    vitals.push({
      metric_type: mapping.metric_type,
      value,
      value_secondary: secondaryVal ? parseFloat(secondaryVal) : null,
      unit: mapping.unit,
      recorded_at,
      source,
    });
  });

  return vitals;
}

function parseXmlContent(xmlStr: string): ParsedVital[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlStr, "text/xml");

  const parseError = doc.querySelector("parsererror");
  if (parseError) throw new Error("Arquivo XML inválido");

  // Detect Apple Health format
  if (doc.querySelector("HealthData") || doc.querySelector("Record[type^='HK']")) {
    return parseAppleHealthXml(doc);
  }

  return parseGenericXml(doc);
}

interface Props {
  onImportComplete: () => void;
}

export default function XmlVitalsImporter({ onImportComplete }: Props) {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [parsed, setParsed] = useState<ParsedVital[]>([]);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    try {
      const text = await file.text();
      const records = parseXmlContent(text);

      if (records.length === 0) {
        toast({ title: "Nenhum registro encontrado", description: "O arquivo não contém dados de saúde reconhecidos.", variant: "destructive" });
        return;
      }

      setParsed(records);
      setDialogOpen(true);
    } catch (err: any) {
      toast({ title: "Erro ao ler XML", description: err.message, variant: "destructive" });
    }

    // Reset input
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleImport = async () => {
    if (!user || !selectedPatientId || parsed.length === 0) return;

    setImporting(true);
    const rows = parsed.map((v) => ({
      user_id: user.id,
      patient_id: selectedPatientId,
      metric_type: v.metric_type,
      value: v.value,
      value_secondary: v.value_secondary ?? null,
      unit: v.unit,
      recorded_at: v.recorded_at,
      source: v.source,
      notes: "Importado via XML",
    }));

    // Insert in batches of 100
    let errorCount = 0;
    for (let i = 0; i < rows.length; i += 100) {
      const batch = rows.slice(i, i + 100);
      const { error } = await supabase.from("wearable_vitals").insert(batch);
      if (error) errorCount++;
    }

    setImporting(false);
    setDialogOpen(false);
    setParsed([]);

    if (errorCount > 0) {
      toast({ title: "Importação parcial", description: `Alguns lotes falharam (${errorCount} erros)`, variant: "destructive" });
    } else {
      toast({ title: "Importação concluída!", description: `${rows.length} registros importados com sucesso.` });
    }

    onImportComplete();
  };

  // Summary by metric type
  const summary = parsed.reduce<Record<string, number>>((acc, v) => {
    acc[v.metric_type] = (acc[v.metric_type] || 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <input ref={fileRef} type="file" accept=".xml" className="hidden" onChange={handleFileChange} />
      <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={!selectedPatientId}>
        <Upload className="h-4 w-4 mr-2" /> Importar XML
      </Button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileUp className="h-5 w-5 text-primary" />
              Importar Dados de Saúde
            </DialogTitle>
            <DialogDescription>
              Arquivo: <span className="font-medium">{fileName}</span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/5 border border-primary/20">
              <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
              <p className="text-sm text-foreground">
                <strong>{parsed.length}</strong> registros encontrados
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Resumo por tipo:</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(summary).map(([type, count]) => (
                  <Badge key={type} variant="secondary" className="text-xs">
                    {metricLabels[type] || type}: {count}
                  </Badge>
                ))}
              </div>
            </div>

            <ScrollArea className="max-h-48">
              <div className="space-y-1">
                {parsed.slice(0, 20).map((v, i) => (
                  <div key={i} className="text-xs text-muted-foreground flex justify-between py-1 px-2 rounded bg-muted/50">
                    <span>{metricLabels[v.metric_type] || v.metric_type}</span>
                    <span className="font-mono">
                      {v.value}{v.value_secondary != null && `/${v.value_secondary}`} {v.unit}
                    </span>
                  </div>
                ))}
                {parsed.length > 20 && (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    ... e mais {parsed.length - 20} registros
                  </p>
                )}
              </div>
            </ScrollArea>

            <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 border">
              <AlertTriangle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                Formatos suportados: Apple Health (export.xml), Google Fit, Samsung Health e formatos genéricos com tags padrão.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleImport} disabled={importing}>
              {importing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Importar {parsed.length} registros
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
