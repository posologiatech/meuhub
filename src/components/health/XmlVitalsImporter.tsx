import { useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Upload, Loader2, FileUp, CheckCircle2, Info, Smartphone, HelpCircle, Archive } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import JSZip from "jszip";

interface ParsedVital {
  metric_type: string;
  value: number;
  value_secondary?: number | null;
  unit: string;
  recorded_at: string;
  source: string;
}

// Maps Apple Health HK identifiers + generic types to our metric types
const typeMapping: Record<string, { metric_type: string; unit: string }> = {
  // Apple Health – quantity types
  "HKQuantityTypeIdentifierHeartRate": { metric_type: "heart_rate", unit: "bpm" },
  "HKQuantityTypeIdentifierRestingHeartRate": { metric_type: "heart_rate", unit: "bpm" },
  "HKQuantityTypeIdentifierWalkingHeartRateAverage": { metric_type: "heart_rate", unit: "bpm" },
  "HKQuantityTypeIdentifierStepCount": { metric_type: "steps", unit: "passos" },
  "HKQuantityTypeIdentifierBodyMass": { metric_type: "weight", unit: "kg" },
  "HKQuantityTypeIdentifierBodyTemperature": { metric_type: "temperature", unit: "°C" },
  "HKQuantityTypeIdentifierOxygenSaturation": { metric_type: "spo2", unit: "%" },
  "HKQuantityTypeIdentifierBloodGlucose": { metric_type: "blood_glucose", unit: "mg/dL" },
  "HKQuantityTypeIdentifierBloodPressureSystolic": { metric_type: "blood_pressure_systolic", unit: "mmHg" },
  "HKQuantityTypeIdentifierBloodPressureDiastolic": { metric_type: "blood_pressure_diastolic", unit: "mmHg" },
  "HKQuantityTypeIdentifierRespiratoryRate": { metric_type: "heart_rate", unit: "bpm" }, // respiratory mapped loosely
  "HKQuantityTypeIdentifierVO2Max": { metric_type: "spo2", unit: "%" },
  // Apple Health – category types
  "HKCategoryTypeIdentifierSleepAnalysis": { metric_type: "sleep_hours", unit: "h" },
  // Generic / Google Fit / Samsung
  "heart_rate": { metric_type: "heart_rate", unit: "bpm" },
  "steps": { metric_type: "steps", unit: "passos" },
  "weight": { metric_type: "weight", unit: "kg" },
  "body_temperature": { metric_type: "temperature", unit: "°C" },
  "oxygen_saturation": { metric_type: "spo2", unit: "%" },
  "blood_glucose": { metric_type: "blood_glucose", unit: "mg/dL" },
  "blood_pressure": { metric_type: "blood_pressure", unit: "mmHg" },
  "sleep": { metric_type: "sleep_hours", unit: "h" },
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

function getXmlAttribute(attrs: string, attribute: string): string | null {
  const regex = new RegExp(`${attribute}\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))`, "i");
  const match = attrs.match(regex);
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? null;
}

function toNumber(raw?: string | null): number | null {
  if (!raw) return null;
  const normalized = raw
    .trim()
    .replace(",", ".")
    .replace(/[^0-9.+-]/g, "");
  if (!normalized) return null;
  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) ? value : null;
}

function decodeFileText(bytes: Uint8Array): string {
  const looksLikeHealthData = (text: string) => {
    const sample = text.slice(0, 10000).toLowerCase();
    return (
      sample.includes("<healthdata") ||
      sample.includes("<clinicaldocument") ||
      sample.includes("<record") ||
      sample.includes("hkquantitytypeidentifier") ||
      sample.includes("hkcategorytypeidentifier") ||
      sample.includes("average heart rate")
    );
  };

  const encodings = ["utf-8", "utf-16le", "utf-16be", "windows-1252"];
  let fallback = "";

  for (const encoding of encodings) {
    try {
      const decoded = new TextDecoder(encoding).decode(bytes);
      if (!fallback) fallback = decoded;
      if (looksLikeHealthData(decoded)) return decoded;
    } catch {
      // Try next encoding
    }
  }

  return fallback;
}

function parseDateFlexible(value?: string): Date | null {
  if (!value) return null;
  const raw = value.trim();
  const normalized = raw
    .replace(/^([0-9]{4}-[0-9]{2}-[0-9]{2})\s+/, "$1T")
    .replace(/\sGMT([+-][0-9]{4})$/, "$1")
    .replace(/([+-][0-9]{2})([0-9]{2})$/, "$1:$2");

  const candidates = [raw, normalized];
  for (const candidate of candidates) {
    const date = new Date(candidate);
    if (!isNaN(date.getTime())) return date;
  }
  return null;
}

function toIsoDate(value?: string): string {
  return parseDateFlexible(value)?.toISOString() || new Date().toISOString();
}

function resolveMetricMapping(type: string) {
  const direct = typeMapping[type] || typeMapping[type.toLowerCase()];
  if (direct) return direct;

  const normalized = type.toLowerCase();
  if (normalized.includes("bloodpressuresystolic") || normalized.includes("systolic")) {
    return { metric_type: "blood_pressure_systolic", unit: "mmHg" };
  }
  if (normalized.includes("bloodpressurediastolic") || normalized.includes("diastolic")) {
    return { metric_type: "blood_pressure_diastolic", unit: "mmHg" };
  }
  if (normalized.includes("heartrate")) return { metric_type: "heart_rate", unit: "bpm" };
  if (normalized.includes("step") || normalized.includes("stepcount")) return { metric_type: "steps", unit: "passos" };
  if (normalized.includes("bodymass") || normalized.includes("weight")) return { metric_type: "weight", unit: "kg" };
  if (normalized.includes("temperature")) return { metric_type: "temperature", unit: "°C" };
  if (normalized.includes("oxygen") || normalized.includes("spo2") || normalized.includes("saturation")) {
    return { metric_type: "spo2", unit: "%" };
  }
  if (normalized.includes("glucose") || normalized.includes("glycemia")) return { metric_type: "blood_glucose", unit: "mg/dL" };
  if (normalized.includes("sleep")) return { metric_type: "sleep_hours", unit: "h" };

  return null;
}

/** Parse Apple Health exportar.xml / export.xml – handles very large files via regex streaming */
function parseAppleHealthText(text: string): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const bpMap = new Map<string, { systolic?: number; diastolic?: number; date: string; source: string }>();

  // Parse opening tag attributes for both <Record .../> and <Record ...>
  const recordRegex = /<record\b([^>]*?)\/?>/gi;
  let match: RegExpExecArray | null;

  while ((match = recordRegex.exec(text)) !== null) {
    const attrs = match[1];

    const type = getXmlAttribute(attrs, "type");
    if (!type) continue;

    const mapping = resolveMetricMapping(type);
    if (!mapping) continue;

    const value = toNumber(getXmlAttribute(attrs, "value"));
    if (value == null) continue;

    const source = getXmlAttribute(attrs, "sourceName") || "Apple Health";
    const recorded_at = toIsoDate(
      getXmlAttribute(attrs, "startDate") ||
        getXmlAttribute(attrs, "creationDate") ||
        getXmlAttribute(attrs, "date"),
    );

    // Blood pressure – pair systolic/diastolic
    if (mapping.metric_type === "blood_pressure_systolic") {
      const key = recorded_at.slice(0, 16);
      const entry = bpMap.get(key) || { date: recorded_at, source };
      entry.systolic = value;
      bpMap.set(key, entry);
      continue;
    }
    if (mapping.metric_type === "blood_pressure_diastolic") {
      const key = recorded_at.slice(0, 16);
      const entry = bpMap.get(key) || { date: recorded_at, source };
      entry.diastolic = value;
      bpMap.set(key, entry);
      continue;
    }

    // SpO2 in Apple Health comes as 0-1
    const finalValue = mapping.metric_type === "spo2" && value <= 1.5 ? value * 100 : value;

    vitals.push({
      metric_type: mapping.metric_type,
      value: finalValue,
      unit: mapping.unit,
      recorded_at,
      source,
    });
  }

  // Sleep analysis – calculate duration from startDate/endDate
  const sleepRegex = /<record\b([^>]*?)\/?>/gi;
  let sleepMatch: RegExpExecArray | null;
  while ((sleepMatch = sleepRegex.exec(text)) !== null) {
    const attrs = sleepMatch[1];
    const type = getXmlAttribute(attrs, "type")?.toLowerCase() || "";
    if (!type.includes("sleepanalysis")) continue;

    const start = parseDateFlexible(getXmlAttribute(attrs, "startDate") || undefined);
    const end = parseDateFlexible(getXmlAttribute(attrs, "endDate") || undefined);
    if (!start || !end) continue;

    const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    if (hours <= 0 || hours >= 24) continue;

    vitals.push({
      metric_type: "sleep_hours",
      value: Math.round(hours * 100) / 100,
      unit: "h",
      recorded_at: start.toISOString(),
      source: getXmlAttribute(attrs, "sourceName") || "Apple Health",
    });
  }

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

/** Parse CDA (export_cda.xml) – extract observations with vital sign codes */
function parseCdaXml(doc: Document): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const ns = doc.documentElement.namespaceURI || "";

  // CDA vital signs are typically in <observation> elements
  const observations = doc.querySelectorAll("observation");
  observations.forEach((obs) => {
    const codeEl = obs.querySelector("code");
    const valueEl = obs.querySelector("value");
    const timeEl = obs.querySelector("effectiveTime");

    if (!codeEl || !valueEl) return;

    const code = codeEl.getAttribute("code") || "";
    const displayName = (codeEl.getAttribute("displayName") || "").toLowerCase();
    const val = parseFloat(valueEl.getAttribute("value") || "");
    if (isNaN(val)) return;

    const unit = valueEl.getAttribute("unit") || "";
    const dateStr = timeEl?.getAttribute("value") || "";
    const recorded_at = toIsoDate(dateStr);

    // Map LOINC codes or display names to our types
    let metric_type = "";
    if (code === "8867-4" || displayName.includes("heart rate") || displayName.includes("frequência cardíaca")) {
      metric_type = "heart_rate";
    } else if (code === "8310-5" || displayName.includes("temperature") || displayName.includes("temperatura")) {
      metric_type = "temperature";
    } else if (code === "29463-7" || displayName.includes("weight") || displayName.includes("peso")) {
      metric_type = "weight";
    } else if (code === "2708-6" || displayName.includes("oxygen") || displayName.includes("spo2")) {
      metric_type = "spo2";
    } else if (code === "2339-0" || displayName.includes("glucose") || displayName.includes("glicemia")) {
      metric_type = "blood_glucose";
    } else if (code === "8480-6" || displayName.includes("systolic") || displayName.includes("sistólica")) {
      metric_type = "blood_pressure";
    } else if (code === "55423-8" || displayName.includes("step") || displayName.includes("passo")) {
      metric_type = "steps";
    }

    if (!metric_type) return;

    vitals.push({
      metric_type,
      value: val,
      unit: metricLabels[metric_type] ? (typeMapping[metric_type]?.unit || unit) : unit,
      recorded_at,
      source: "CDA Export",
    });
  });

  return vitals;
}

function parseAppleHealthTextFallback(text: string): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const bpMap = new Map<string, { systolic?: number; diastolic?: number; date: string; source: string }>();
  const recordRegex = /<record\b([^>]*?)>/gi;
  let match: RegExpExecArray | null;

  while ((match = recordRegex.exec(text)) !== null) {
    const attrs = match[1] || "";
    const type = getXmlAttribute(attrs, "type");
    if (!type) continue;

    const mapping = resolveMetricMapping(type);
    if (!mapping) continue;

    const value = toNumber(getXmlAttribute(attrs, "value"));
    if (value == null) continue;

    const recorded_at = toIsoDate(
      getXmlAttribute(attrs, "startDate") ||
        getXmlAttribute(attrs, "creationDate") ||
        getXmlAttribute(attrs, "date"),
    );
    const source = getXmlAttribute(attrs, "sourceName") || "Apple Health";

    if (mapping.metric_type === "blood_pressure_systolic") {
      const key = recorded_at.slice(0, 16);
      const entry = bpMap.get(key) || { date: recorded_at, source };
      entry.systolic = value;
      bpMap.set(key, entry);
      continue;
    }

    if (mapping.metric_type === "blood_pressure_diastolic") {
      const key = recorded_at.slice(0, 16);
      const entry = bpMap.get(key) || { date: recorded_at, source };
      entry.diastolic = value;
      bpMap.set(key, entry);
      continue;
    }

    const finalValue = mapping.metric_type === "spo2" && value <= 1.5 ? value * 100 : value;
    vitals.push({
      metric_type: mapping.metric_type,
      value: finalValue,
      unit: mapping.unit,
      recorded_at,
      source,
    });
  }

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

/** Parse ECG CSV files – extract heart rate average */
function parseEcgCsv(text: string, fileName: string): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const lines = text.split("\n").filter((l) => l.trim());

  // Apple Health ECG CSVs typically have a header section with metadata
  // then columns of voltage samples. The average HR is in the header.
  let avgHr: number | null = null;
  let dateStr = "";

  for (const line of lines.slice(0, 20)) {
    // Look for average heart rate in header
    const hrMatch = line.match(/(?:Average Heart Rate|Frequência Cardíaca Média|averageHeartRate)[,:]?\s*(\d+)/i);
    if (hrMatch) {
      avgHr = parseFloat(hrMatch[1]);
    }
    // Look for date
    const dateMatch = line.match(/(\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2})/);
    if (dateMatch && !dateStr) {
      dateStr = dateMatch[1];
    }
  }

  // Fallback: ECG CSV com coluna explícita de frequência cardíaca
  if (!avgHr && lines.length >= 2) {
    const delimiter = lines[0].includes(";") ? ";" : ",";
    const headers = lines[0].split(delimiter).map((h) => h.trim().toLowerCase());
    const hrIndex = headers.findIndex((h) =>
      /(heart.?rate|average.?heart.?rate|frequ[eê]ncia.?card[ií]aca)/i.test(h),
    );

    if (hrIndex >= 0) {
      for (let i = 1; i < Math.min(lines.length, 200); i++) {
        const cols = lines[i].split(delimiter);
        const candidate = toNumber(cols[hrIndex]);
        if (candidate != null && candidate > 20 && candidate < 300) {
          avgHr = candidate;
          break;
        }
      }
    }
  }

  // Try extracting date from filename: ecg_2024-01-15_1.csv
  if (!dateStr) {
    const fnMatch = fileName.match(/ecg_(\d{4}-\d{2}-\d{2})/);
    if (fnMatch) dateStr = fnMatch[1] + "T00:00";
  }

  if (avgHr && avgHr > 20 && avgHr < 300) {
    vitals.push({
      metric_type: "heart_rate",
      value: avgHr,
      unit: "bpm",
      recorded_at: toIsoDate(dateStr),
      source: "ECG Apple Watch",
    });
  }

  return vitals;
}

function parseFileContent(text: string, fileName: string): ParsedVital[] {
  const lower = fileName.toLowerCase();

  // CSV files (ECG)
  if (lower.endsWith(".csv")) {
    return parseEcgCsv(text, fileName);
  }

  // XML files
  if (lower.endsWith(".xml")) {
    // Check if it's CDA
    if (text.includes("ClinicalDocument") || lower.includes("cda")) {
      try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(text, "text/xml");
        if (!doc.querySelector("parsererror")) {
          return parseCdaXml(doc);
        }
      } catch {}
    }

    // Check if it's Apple Health (use regex parser for large files)
    const sample = text.slice(0, 20000).toLowerCase();
    if (sample.includes("<healthdata") || sample.includes("hkquantitytypeidentifier") || sample.includes("hkcategorytypeidentifier") || sample.includes("<record") || lower.includes("exportar.xml") || lower.includes("export.xml")) {
      try {
        return parseAppleHealthText(text);
      } catch {
        return parseAppleHealthTextFallback(text);
      }
    }

    // Generic XML via DOM
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(text, "text/xml");
      if (!doc.querySelector("parsererror")) {
        const tags = ["record", "entry", "measurement", "vital", "data", "Record", "Entry", "Measurement"];
        for (const tag of tags) {
          const found = doc.querySelectorAll(tag);
          if (found.length > 0) {
            const vitals: ParsedVital[] = [];
            found.forEach((el) => {
              const type = el.getAttribute("type") || el.getAttribute("metric_type") || el.getAttribute("name") || el.tagName;
              const mapping = resolveMetricMapping(type);
              if (!mapping) return;
              const rawValue = el.getAttribute("value") || el.textContent || "";
              const value = parseFloat(rawValue.replace(",", "."));
              if (isNaN(value)) return;
              const ds = el.getAttribute("date") || el.getAttribute("startDate") || el.getAttribute("recorded_at") || "";
              const src = el.getAttribute("source") || el.getAttribute("sourceName") || "XML Import";
              vitals.push({
                metric_type: mapping.metric_type,
                value,
                value_secondary: el.getAttribute("value_secondary") ? parseFloat(el.getAttribute("value_secondary")!) : null,
                unit: mapping.unit,
                recorded_at: toIsoDate(ds),
                source: src,
              });
            });
            return vitals;
          }
        }
      }
    } catch {}
  }

  throw new Error("Formato de arquivo não reconhecido");
}

interface Props {
  onImportComplete: () => void;
}

export default function XmlVitalsImporter({ onImportComplete }: Props) {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [parsed, setParsed] = useState<ParsedVital[]>([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [parsing, setParsing] = useState(false);
  const [fileNames, setFileNames] = useState<string[]>([]);

  const processFileEntries = async (
    entries: { name: string; getBytes: () => Promise<Uint8Array> }[],
  ): Promise<{ names: string[]; records: ParsedVital[]; parseErrors: string[] }> => {
    const names: string[] = [];
    let allRecords: ParsedVital[] = [];
    const parseErrors: string[] = [];

    for (const entry of entries) {
      const lower = entry.name.toLowerCase();
      // Skip non-data files and directories
      if (lower.includes("__macosx") || lower.includes(".ds_store") || lower.includes("metadata") || lower.endsWith(".gpx") || lower.endsWith(".json")) continue;
      // Only process xml and csv
      if (!lower.endsWith(".xml") && !lower.endsWith(".csv")) continue;
      // Skip workout route files (large GPX-like XML files with no vitals)
      if (lower.includes("workout-routes") || lower.includes("route_")) continue;

      names.push(entry.name.split("/").pop() || entry.name);

      try {
        const bytes = await entry.getBytes();
        const text = decodeFileText(bytes);
        let records: ParsedVital[] = [];

        try {
          records = parseFileContent(text, entry.name);
        } catch {
          // Fallback extra para exportações Apple Health com variações de estrutura/encoding
          if (lower.includes("exportar.xml") || lower.includes("export.xml") || text.toLowerCase().includes("<healthdata")) {
            records = parseAppleHealthTextFallback(text);
          } else {
            throw new Error("parse_failed");
          }
        }

        allRecords = allRecords.concat(records);
      } catch {
        parseErrors.push(entry.name.split("/").pop() || entry.name);
      }
    }

    return { names, records: allRecords, parseErrors };
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setParsing(true);

    try {
      let allNames: string[] = [];
      let allRecords: ParsedVital[] = [];
      let parseErrors: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        if (file.name.toLowerCase().endsWith(".zip")) {
          // Extract ZIP and process all files inside
          const zip = await JSZip.loadAsync(file);
          const entries: { name: string; getBytes: () => Promise<Uint8Array> }[] = [];

          zip.forEach((relativePath, zipEntry) => {
            if (!zipEntry.dir) {
              entries.push({
                name: relativePath,
                getBytes: () => zipEntry.async("uint8array"),
              });
            }
          });

          const { names, records, parseErrors: fileErrors } = await processFileEntries(entries);
          allNames.push(`${file.name} (${names.length} arquivos)`);
          allRecords = allRecords.concat(records);
          parseErrors = parseErrors.concat(fileErrors);
        } else {
          // Process individual file
          const { names, records, parseErrors: fileErrors } = await processFileEntries([{
            name: file.name,
            getBytes: async () => new Uint8Array(await file.arrayBuffer()),
          }]);
          allNames = allNames.concat(names);
          allRecords = allRecords.concat(records);
          parseErrors = parseErrors.concat(fileErrors);
        }
      }

      setParsing(false);
      setFileNames(allNames);

      if (allRecords.length === 0) {
        const failedHint = parseErrors.length > 0 ? ` (${parseErrors.slice(0, 3).join(", ")}${parseErrors.length > 3 ? ", ..." : ""})` : "";
        toast({ title: "Nenhum registro encontrado", description: `Os arquivos não contêm dados de saúde reconhecidos${failedHint}.`, variant: "destructive" });
        return;
      }

      setParsed(allRecords);
      setDialogOpen(true);
    } catch (err: any) {
      setParsing(false);
      toast({ title: "Erro ao processar arquivo", description: err.message, variant: "destructive" });
    }

    if (fileRef.current) fileRef.current.value = "";
  };

  const handleImport = async () => {
    if (!user || !selectedPatientId || parsed.length === 0) return;

    setImporting(true);
    setImportProgress(0);

    const rows = parsed.map((v) => ({
      user_id: user.id,
      patient_id: selectedPatientId,
      metric_type: v.metric_type,
      value: v.value,
      value_secondary: v.value_secondary ?? null,
      unit: v.unit,
      recorded_at: v.recorded_at,
      source: v.source,
      notes: "Importado via arquivo",
    }));

    const batchSize = 100;
    const totalBatches = Math.ceil(rows.length / batchSize);
    let errorCount = 0;

    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const { error } = await supabase.from("wearable_vitals").insert(batch);
      if (error) errorCount++;
      setImportProgress(Math.round(((i / batchSize + 1) / totalBatches) * 100));
    }

    setImporting(false);
    setImportProgress(0);
    setDialogOpen(false);
    setParsed([]);

    if (errorCount > 0) {
      toast({ title: "Importação parcial", description: `Alguns lotes falharam (${errorCount} erros)`, variant: "destructive" });
    } else {
      toast({ title: "Importação concluída!", description: `${rows.length} registros importados com sucesso.` });
    }

    onImportComplete();
  };

  const summary = parsed.reduce<Record<string, number>>((acc, v) => {
    acc[v.metric_type] = (acc[v.metric_type] || 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept=".xml,.csv,.zip"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex items-center gap-1">
        <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={!selectedPatientId || parsing}>
          {parsing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
          Importar Arquivo
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setHelpOpen(true)}>
          <HelpCircle className="h-4 w-4" />
        </Button>
      </div>

      {/* Help dialog – how to export from apps */}
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-primary" />
              Como exportar seus dados de saúde
            </DialogTitle>
            <DialogDescription>
              Siga as instruções do seu aplicativo para exportar os dados
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh]">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="apple">
                <AccordionTrigger className="text-sm font-medium">
                  🍎 Apple Health (iPhone)
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <ol className="list-decimal pl-4 space-y-2">
                      <li>Abra o app <strong className="text-foreground">Saúde</strong> no iPhone</li>
                      <li>Toque na sua <strong className="text-foreground">foto de perfil</strong> (canto superior direito)</li>
                      <li>Role até o final e toque em <strong className="text-foreground">"Exportar Todos os Dados de Saúde"</strong></li>
                      <li>Confirme tocando em <strong className="text-foreground">"Exportar"</strong></li>
                      <li>Aguarde o processamento (pode levar alguns minutos)</li>
                      <li>Escolha onde salvar o arquivo <strong className="text-foreground">ZIP</strong></li>
                    </ol>
                    <div className="p-3 rounded-lg bg-accent/50 border border-accent space-y-1 my-2">
                      <p className="text-xs font-medium text-foreground flex items-center gap-1">
                        <Archive className="h-3 w-3" /> Importação direta do ZIP
                      </p>
                      <p className="text-xs">
                        Você pode importar o arquivo <strong>.zip</strong> diretamente — sem precisar descompactar! O sistema lê automaticamente todos os arquivos dentro do ZIP.
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-1">
                      <p className="text-xs font-medium text-foreground">Arquivos na pasta exportada:</p>
                      <ul className="text-xs space-y-1">
                        <li>📄 <strong>exportar.xml</strong> — Arquivo principal com todos os sinais vitais (selecione este)</li>
                        <li>📄 <strong>export_cda.xml</strong> — Dados clínicos em formato CDA (também suportado)</li>
                        <li>📁 <strong>electrocardiograms/</strong> — CSVs de ECG do Apple Watch (suportado)</li>
                        <li>📁 <strong>workout-routes/</strong> — Rotas GPS de exercícios (.gpx, ignorado)</li>
                      </ul>
                    </div>
                    <p className="text-xs">
                      <strong className="text-foreground">Dica:</strong> Você pode selecionar múltiplos arquivos ao mesmo tempo (ex: exportar.xml + vários ECGs).
                    </p>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="samsung">
                <AccordionTrigger className="text-sm font-medium">
                  📱 Samsung Health
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <ol className="list-decimal pl-4 space-y-2">
                      <li>Abra o <strong className="text-foreground">Samsung Health</strong></li>
                      <li>Toque em <strong className="text-foreground">⋯ (Menu)</strong> → <strong className="text-foreground">Configurações</strong></li>
                      <li>Toque em <strong className="text-foreground">"Baixar dados pessoais"</strong></li>
                      <li>Selecione os dados que deseja exportar</li>
                      <li>Aguarde o download e descompacte o arquivo</li>
                    </ol>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="google">
                <AccordionTrigger className="text-sm font-medium">
                  🏃 Google Fit
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <ol className="list-decimal pl-4 space-y-2">
                      <li>Acesse <strong className="text-foreground">takeout.google.com</strong></li>
                      <li>Desmarque tudo e selecione apenas <strong className="text-foreground">"Fit"</strong></li>
                      <li>Clique em <strong className="text-foreground">"Próxima etapa"</strong> e exporte</li>
                      <li>Baixe e descompacte o ZIP</li>
                      <li>Selecione os arquivos XML da pasta exportada</li>
                    </ol>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="formats">
                <AccordionTrigger className="text-sm font-medium">
                  📋 Formatos Suportados
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-2 rounded bg-muted/50">
                        <p className="font-medium text-foreground text-xs">.xml</p>
                        <p className="text-xs">Apple Health, CDA, formatos genéricos</p>
                      </div>
                      <div className="p-2 rounded bg-muted/50">
                        <p className="font-medium text-foreground text-xs">.csv</p>
                        <p className="text-xs">Eletrocardiogramas (ECG)</p>
                      </div>
                      <div className="p-2 rounded bg-muted/50">
                        <p className="font-medium text-foreground text-xs">.zip</p>
                        <p className="text-xs">Export completo (Apple Health, etc.)</p>
                      </div>
                    </div>
                    <p className="text-xs">
                      Dados lidos: Freq. Cardíaca, Passos, Peso, Pressão Arterial, SpO2, Temperatura, Glicemia e Sono.
                    </p>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => setHelpOpen(false)}>Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import preview dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileUp className="h-5 w-5 text-primary" />
              Importar Dados de Saúde
            </DialogTitle>
            <DialogDescription>
              {fileNames.length === 1
                ? `Arquivo: ${fileNames[0]}`
                : `${fileNames.length} arquivos selecionados`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/5 border border-primary/20">
              <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
              <p className="text-sm text-foreground">
                <strong>{parsed.length.toLocaleString("pt-BR")}</strong> registros encontrados
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Resumo por tipo:</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(summary).map(([type, count]) => (
                  <Badge key={type} variant="secondary" className="text-xs">
                    {metricLabels[type] || type}: {count.toLocaleString("pt-BR")}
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
                    ... e mais {(parsed.length - 20).toLocaleString("pt-BR")} registros
                  </p>
                )}
              </div>
            </ScrollArea>

            {importing && (
              <div className="space-y-1">
                <Progress value={importProgress} className="h-2" />
                <p className="text-xs text-muted-foreground text-center">{importProgress}%</p>
              </div>
            )}

            {parsed.length > 5000 && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 border">
                <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">
                  Arquivo grande detectado. A importação será feita em lotes e pode levar alguns minutos.
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={importing}>Cancelar</Button>
            <Button onClick={handleImport} disabled={importing}>
              {importing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Importar {parsed.length.toLocaleString("pt-BR")} registros
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
