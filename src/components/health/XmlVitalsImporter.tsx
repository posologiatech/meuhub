import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Upload, Loader2, FileUp, CheckCircle2, Info, Smartphone, HelpCircle, Archive, Moon, FolderOpen } from "lucide-react";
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
  "HKQuantityTypeIdentifierRespiratoryRate": { metric_type: "resp_rate", unit: "brpm" },
  "HKQuantityTypeIdentifierVO2Max": { metric_type: "spo2", unit: "%" },
  "HKQuantityTypeIdentifierHeartRateVariabilitySDNN": { metric_type: "hrv", unit: "ms" },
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
  sleep_quality: "Qualidade Sono",
  sleep_deep: "Sono Profundo",
  sleep_efficiency: "Eficiência Sono",
  sleep_bpm: "FC Sono",
  waking_bpm: "FC Despertar",
  hrv: "HRV",
  sleep_spo2: "SpO2 Sono",
  resp_rate: "Freq. Respiratória",
  sleep_awake: "Tempo Acordado",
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
  if (normalized.includes("heartratevariability") || normalized.includes("hrv")) return { metric_type: "hrv", unit: "ms" };
  if (normalized.includes("heartrate")) return { metric_type: "heart_rate", unit: "bpm" };
  if (normalized.includes("step") || normalized.includes("stepcount")) return { metric_type: "steps", unit: "passos" };
  if (normalized.includes("bodymass") || normalized.includes("weight")) return { metric_type: "weight", unit: "kg" };
  if (normalized.includes("temperature")) return { metric_type: "temperature", unit: "°C" };
  if (normalized.includes("oxygen") || normalized.includes("spo2") || normalized.includes("saturation")) {
    return { metric_type: "spo2", unit: "%" };
  }
  if (normalized.includes("glucose") || normalized.includes("glycemia")) return { metric_type: "blood_glucose", unit: "mg/dL" };
  if (normalized.includes("respiratory")) return { metric_type: "resp_rate", unit: "brpm" };
  if (normalized.includes("sleep")) return { metric_type: "sleep_hours", unit: "h" };

  return null;
}

type BloodPressureBucket = {
  systolic?: number;
  diastolic?: number;
  date: string;
  source: string;
};

function parseAppleHealthRecordAttrs(
  attrs: string,
  seenKeys: Set<string>,
  bpMap: Map<string, BloodPressureBucket>,
  vitals: ParsedVital[],
) {
  const type = getXmlAttribute(attrs, "type");
  if (!type) return;

  const mapping = resolveMetricMapping(type);
  if (!mapping) return;

  const value = toNumber(getXmlAttribute(attrs, "value"));
  if (value == null) return;

  const source = getXmlAttribute(attrs, "sourceName") || "Apple Health";
  const recorded_at = toIsoDate(
    getXmlAttribute(attrs, "startDate") ||
      getXmlAttribute(attrs, "creationDate") ||
      getXmlAttribute(attrs, "date"),
  );

  const dedupeKey = `${mapping.metric_type}|${recorded_at}|${value}`;
  if (seenKeys.has(dedupeKey)) return;
  seenKeys.add(dedupeKey);

  if (mapping.metric_type === "blood_pressure_systolic") {
    const key = recorded_at.slice(0, 16);
    const entry = bpMap.get(key) || { date: recorded_at, source };
    entry.systolic = value;
    bpMap.set(key, entry);
    return;
  }

  if (mapping.metric_type === "blood_pressure_diastolic") {
    const key = recorded_at.slice(0, 16);
    const entry = bpMap.get(key) || { date: recorded_at, source };
    entry.diastolic = value;
    bpMap.set(key, entry);
    return;
  }

  if (type.toLowerCase().includes("sleepanalysis")) {
    const start = parseDateFlexible(getXmlAttribute(attrs, "startDate") || undefined);
    const endD = parseDateFlexible(getXmlAttribute(attrs, "endDate") || undefined);
    if (start && endD) {
      const hours = (endD.getTime() - start.getTime()) / (1000 * 60 * 60);
      if (hours > 0 && hours < 24) {
        vitals.push({
          metric_type: "sleep_hours",
          value: Math.round(hours * 100) / 100,
          unit: "h",
          recorded_at: start.toISOString(),
          source,
        });
      }
    }
    return;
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

function pushMergedBloodPressure(bpMap: Map<string, BloodPressureBucket>, vitals: ParsedVital[]) {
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
}

// =================== CHUNKED APPLE HEALTH PARSER ===================
// Process large XML text in overlapping chunks to avoid memory issues

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB per chunk
const OVERLAP = 2000; // overlap chars to avoid splitting records at boundaries
const LARGE_XML_STREAM_THRESHOLD = 100 * 1024 * 1024; // 100MB

function parseAppleHealthChunked(text: string): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const bpMap = new Map<string, BloodPressureBucket>();
  const seenKeys = new Set<string>();

  const totalLength = text.length;
  let offset = 0;

  while (offset < totalLength) {
    const end = Math.min(offset + CHUNK_SIZE, totalLength);
    const chunkStart = offset === 0 ? 0 : offset - OVERLAP;
    const chunk = text.slice(chunkStart, end);

    const recordRegex = /<record\b([^>]*?)\/?>/gi;
    let match: RegExpExecArray | null;

    while ((match = recordRegex.exec(chunk)) !== null) {
      // Skip matches in overlap zone (already processed in previous chunk)
      if (offset > 0 && (chunkStart + match.index) < offset) continue;

      parseAppleHealthRecordAttrs(match[1], seenKeys, bpMap, vitals);
    }

    offset = end;
  }

  pushMergedBloodPressure(bpMap, vitals);

  return vitals;
}

function createTextDecoderFromBom(bytes: Uint8Array): TextDecoder {
  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le");
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be");
  }
  return new TextDecoder("utf-8");
}

function parseAppleRecordsChunk(
  chunk: string,
  seenKeys: Set<string>,
  bpMap: Map<string, BloodPressureBucket>,
  vitals: ParsedVital[],
) {
  const recordRegex = /<record\b([^>]*?)\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = recordRegex.exec(chunk)) !== null) {
    parseAppleHealthRecordAttrs(match[1], seenKeys, bpMap, vitals);
  }
}

function parseAppleHealthFromBytes(bytes: Uint8Array): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const bpMap = new Map<string, BloodPressureBucket>();
  const seenKeys = new Set<string>();
  const decoder = createTextDecoderFromBom(bytes);
  const BYTE_CHUNK_SIZE = 2 * 1024 * 1024;
  let carry = "";

  for (let offset = 0; offset < bytes.length; offset += BYTE_CHUNK_SIZE) {
    const end = Math.min(offset + BYTE_CHUNK_SIZE, bytes.length);
    const decoded = decoder.decode(bytes.slice(offset, end), { stream: end < bytes.length });
    const combined = carry + decoded;
    const splitAt = combined.lastIndexOf(">");

    if (splitAt < 0) {
      carry = combined.slice(-OVERLAP);
      continue;
    }

    const safeChunk = combined.slice(0, splitAt + 1);
    carry = combined.slice(splitAt + 1);
    parseAppleRecordsChunk(safeChunk, seenKeys, bpMap, vitals);
  }

  if (carry) {
    parseAppleRecordsChunk(carry, seenKeys, bpMap, vitals);
  }

  pushMergedBloodPressure(bpMap, vitals);

  return vitals;
}

async function parseAppleHealthFromBlob(blob: Blob): Promise<ParsedVital[]> {
  const vitals: ParsedVital[] = [];
  const bpMap = new Map<string, BloodPressureBucket>();
  const seenKeys = new Set<string>();
  const reader = blob.stream().getReader();

  let decoder: TextDecoder | null = null;
  let carry = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (!value) continue;

    if (!decoder) decoder = createTextDecoderFromBom(value);
    const decoded = decoder.decode(value, { stream: true });
    const combined = carry + decoded;
    const splitAt = combined.lastIndexOf(">");

    if (splitAt < 0) {
      carry = combined.slice(-OVERLAP);
      continue;
    }

    const safeChunk = combined.slice(0, splitAt + 1);
    carry = combined.slice(splitAt + 1);
    parseAppleRecordsChunk(safeChunk, seenKeys, bpMap, vitals);
  }

  if (decoder) {
    const tail = carry + decoder.decode();
    if (tail) parseAppleRecordsChunk(tail, seenKeys, bpMap, vitals);
  }

  pushMergedBloodPressure(bpMap, vitals);
  return vitals;
}

/** Parse CDA (export_cda.xml) */
function parseCdaXml(doc: Document): ParsedVital[] {
  const vitals: ParsedVital[] = [];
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

/** Parse ECG CSV files */
function parseEcgCsv(text: string, fileName: string): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const lines = text.split("\n").filter((l) => l.trim());

  let avgHr: number | null = null;
  let dateStr = "";

  for (const line of lines.slice(0, 20)) {
    const hrMatch = line.match(/(?:Average Heart Rate|Frequência Cardíaca Média|averageHeartRate)[,:]?\s*(\d+)/i);
    if (hrMatch) avgHr = parseFloat(hrMatch[1]);
    const dateMatch = line.match(/(\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2})/);
    if (dateMatch && !dateStr) dateStr = dateMatch[1];
  }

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

// =================== GENERIC CSV PARSER ===================

// Alias dictionary mapping CSV headers to wearable_vitals metric types
const GENERIC_CSV_ALIASES: Record<string, { metric_type: string; unit: string; isTime?: boolean }> = {};

const aliasEntries: Array<{ aliases: string[]; metric_type: string; unit: string; isTime?: boolean }> = [
  { aliases: ["heart_rate", "hr", "bpm", "pulse", "frequencia cardiaca", "frequência cardíaca", "avg_hr", "resting_hr", "average_heart_rate", "resting heart rate", "heartrate", "fc", "avg hr", "mean_hr", "hr_avg", "heart rate"], metric_type: "heart_rate", unit: "bpm" },
  { aliases: ["steps", "passos", "step_count", "total_steps", "step count", "daily_steps", "stepscount"], metric_type: "steps", unit: "passos" },
  { aliases: ["weight", "peso", "body_weight", "mass", "massa", "body weight", "body_mass", "kg"], metric_type: "weight", unit: "kg" },
  { aliases: ["sleep", "total_sleep", "asleep", "sleep_duration", "duration", "sono", "total sleep", "sleep duration", "time_asleep", "total_sleep_duration", "sleep_time", "horas de sono", "hours_slept"], metric_type: "sleep_hours", unit: "h", isTime: true },
  { aliases: ["spo2", "oxygen", "blood_oxygen", "oxigenio", "oxigênio", "oxygen_saturation", "spo2_avg", "avg_spo2", "blood oxygen", "o2", "oxygen saturation"], metric_type: "spo2", unit: "%" },
  { aliases: ["temperature", "temp", "temperatura", "body_temp", "body_temperature", "skin_temperature", "skin temp", "body temperature"], metric_type: "temperature", unit: "°C" },
  { aliases: ["glucose", "blood_glucose", "glicemia", "blood_sugar", "blood glucose", "blood sugar", "glycemia", "glicose"], metric_type: "blood_glucose", unit: "mg/dL" },
  { aliases: ["systolic", "pressao_sistolica", "pressão sistólica", "systolic_bp", "sys", "pa_sistolica", "bp_systolic"], metric_type: "blood_pressure_systolic", unit: "mmHg" },
  { aliases: ["diastolic", "pressao_diastolica", "pressão diastólica", "diastolic_bp", "dia", "pa_diastolica", "bp_diastolic"], metric_type: "blood_pressure_diastolic", unit: "mmHg" },
  { aliases: ["hrv", "heart_rate_variability", "rmssd", "sdnn", "variabilidade", "heart rate variability", "hrv_rmssd", "hrv_sdnn", "variabilidade cardiaca"], metric_type: "hrv", unit: "ms" },
  { aliases: ["respiratory_rate", "resp_rate", "breathing_rate", "respiracao", "respiração", "respiration", "breath_rate", "brpm", "respiratory rate", "breathing rate", "resp", "rr"], metric_type: "resp_rate", unit: "brpm" },
  { aliases: ["sleep_quality", "qualidade", "qualidade do sono", "sleep quality", "quality"], metric_type: "sleep_quality", unit: "h", isTime: true },
  { aliases: ["deep_sleep", "sono_profundo", "deep", "sono profundo", "deep sleep"], metric_type: "sleep_deep", unit: "h", isTime: true },
  { aliases: ["sleep_efficiency", "eficiência", "eficiencia", "efficiency", "sleep efficiency"], metric_type: "sleep_efficiency", unit: "%" },
  { aliases: ["sleep_bpm", "sleepbpm", "bpmsono", "sleep hr", "fc sono", "sleep_hr", "avg_sleep_hr"], metric_type: "sleep_bpm", unit: "bpm" },
  { aliases: ["waking_bpm", "wakingbpm", "bpmdia", "waking hr", "fc despertar", "waking_hr", "morning_hr"], metric_type: "waking_bpm", unit: "bpm" },
  { aliases: ["sleep_spo2", "spo2_sleep", "spo2 sono", "avg_spo2_sleep"], metric_type: "sleep_spo2", unit: "%" },
  { aliases: ["calories", "calorias", "kcal", "active_calories", "total_calories", "energy", "cal"], metric_type: "calories", unit: "kcal" },
];

for (const entry of aliasEntries) {
  for (const alias of entry.aliases) {
    GENERIC_CSV_ALIASES[alias.toLowerCase()] = { metric_type: entry.metric_type, unit: entry.unit, isTime: entry.isTime };
  }
}

const DATE_ALIASES = ["datetime", "timestamp", "iso8601", "fromdate", "datainício", "datainicio", "recorded_at", "start_date", "bedtime_start", "summary_date", "calendar_date", "report_date", "date", "data", "day", "dia", "created_at", "start"];
const TIME_ALIASES = ["time", "hora", "hour", "clock", "timeofday"];

// Epoch column detection: Mi Band / Zepp / Huawei often emit timestamp in ms or s
const EPOCH_ALIASES = ["timestamp", "time", "datetime", "date", "epoch", "ts", "millis", "milliseconds", "unix"];

function tryParseEpoch(value: string): Date | null {
  const trimmed = (value || "").trim();
  if (!trimmed) return null;
  // Pure digits only
  if (!/^-?\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  // Heuristic: > 10^12 → ms; 10^9..10^12 → seconds; otherwise probably not an epoch
  if (n > 1e12 && n < 4e13) return new Date(n);
  if (n > 1e9 && n <= 1e12) return new Date(n * 1000);
  return null;
}

function detectDelimiter(line: string): string {
  const semicolonCount = (line.match(/;/g) || []).length;
  const commaCount = (line.match(/,/g) || []).length;
  const tabCount = (line.match(/\t/g) || []).length;
  if (tabCount >= 3 && tabCount >= semicolonCount && tabCount >= commaCount) return "\t";
  if (semicolonCount >= 3 && semicolonCount >= commaCount) return ";";
  return ",";
}

function detectSource(fileName: string, headers: string[]): string {
  const fn = fileName.toLowerCase();
  const allH = headers.join(" ").toLowerCase();
  if (fn.includes("autosleep")) return "AutoSleep";
  if (fn.includes("oura") || allH.includes("readiness") || allH.includes("bedtime_start")) return "Oura";
  if (fn.includes("garmin") || allH.includes("garmin")) return "Garmin";
  if (fn.includes("fitbit") || allH.includes("fitbit")) return "Fitbit";
  if (fn.includes("whoop") || allH.includes("whoop") || allH.includes("strain")) return "WHOOP";
  if (fn.includes("withings") || fn.includes("health_mate") || allH.includes("withings")) return "Withings";
  if (fn.includes("samsung") || allH.includes("samsung")) return "Samsung Health";
  if (fn.includes("polar") || allH.includes("polar")) return "Polar";
  if (fn.includes("coros") || allH.includes("coros")) return "COROS";
  if (fn.includes("suunto") || allH.includes("suunto")) return "Suunto";
  if (fn.includes("xiaomi") || fn.includes("mi_fit") || allH.includes("xiaomi")) return "Xiaomi/Mi Fit";
  if (fn.includes("huawei") || allH.includes("huawei")) return "Huawei Health";
  if (fn.includes("ecg")) return "ECG";
  return "CSV Genérico";
}

function resolveHeaderToMetric(header: string): { metric_type: string; unit: string; isTime?: boolean } | null {
  const normalized = header.trim().toLowerCase().replace(/[_\-\s]+/g, " ").replace(/[()]/g, "");
  // Exact match
  if (GENERIC_CSV_ALIASES[normalized]) return GENERIC_CSV_ALIASES[normalized];
  // Try with underscores
  const underscored = normalized.replace(/ /g, "_");
  if (GENERIC_CSV_ALIASES[underscored]) return GENERIC_CSV_ALIASES[underscored];
  // Partial match
  for (const [alias, mapping] of Object.entries(GENERIC_CSV_ALIASES)) {
    if (normalized.includes(alias) || alias.includes(normalized)) return mapping;
  }
  return null;
}

function parseTimeValueToHours(val: string): number | null {
  const trimmed = val.trim();
  const timeMatch = trimmed.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (timeMatch) {
    return parseInt(timeMatch[1]) + parseInt(timeMatch[2]) / 60 + (timeMatch[3] ? parseInt(timeMatch[3]) / 3600 : 0);
  }
  return null;
}

function parseGenericCsvValue(val: string, isTime?: boolean): number | null {
  if (!val || !val.trim()) return null;
  const trimmed = val.trim();
  // Remove % suffix
  const cleaned = trimmed.replace(/%$/, "").trim();
  if (isTime) {
    const timeVal = parseTimeValueToHours(cleaned);
    if (timeVal != null) return timeVal;
  }
  // Locale-aware: try comma as decimal separator
  const normalized = cleaned.replace(",", ".");
  const num = parseFloat(normalized);
  return Number.isFinite(num) ? num : null;
}

function sanitizeGenericValue(value: number | null, metric_type: string): number | null {
  if (value == null) return null;
  switch (metric_type) {
    case "heart_rate": case "sleep_bpm": case "waking_bpm": return value >= 20 && value <= 300 ? value : null;
    case "steps": return value >= 0 && value <= 200000 ? value : null;
    case "weight": return value >= 1 && value <= 500 ? value : null;
    case "sleep_hours": case "sleep_quality": case "sleep_deep": case "sleep_awake": return value >= 0 && value <= 24 ? value : null;
    case "spo2": case "sleep_spo2": case "sleep_efficiency": return value >= 0 && value <= 100 ? value : null;
    case "temperature": return value >= 30 && value <= 45 ? value : null;
    case "blood_glucose": return value >= 10 && value <= 1000 ? value : null;
    case "blood_pressure_systolic": return value >= 50 && value <= 300 ? value : null;
    case "blood_pressure_diastolic": return value >= 20 && value <= 200 ? value : null;
    case "hrv": return value >= 0 && value <= 500 ? value : null;
    case "resp_rate": return value >= 3 && value <= 60 ? value : null;
    case "calories": return value >= 0 && value <= 50000 ? value : null;
    default: return value;
  }
}

function parseGenericCsv(text: string, fileName: string): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length < 2) return vitals;

  const delimiter = detectDelimiter(lines[0]);
  const headers = lines[0].split(delimiter).map((h) => h.trim());
  const detectedSource = detectSource(fileName, headers);
  // For generic CSVs, prefer file name (without extension) as source — helps disambiguate
  const cleanFileName = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  const source = detectedSource === "CSV Genérico" && cleanFileName ? cleanFileName : detectedSource;

  // Find date column (prioritizes datetime over time-only)
  let dateColIdx = -1;
  let timeColIdx = -1;
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i].toLowerCase().replace(/[_\-\s]+/g, " ").replace(/[()]/g, "").trim();
    if (dateColIdx < 0 && DATE_ALIASES.some(a => h === a || h.startsWith(a + " ") || h.endsWith(" " + a) || h === a)) {
      dateColIdx = i;
    } else if (timeColIdx < 0 && TIME_ALIASES.some(a => h === a)) {
      timeColIdx = i;
    }
  }
  // Second pass: looser match for date
  if (dateColIdx < 0) {
    for (let i = 0; i < headers.length; i++) {
      const h = headers[i].toLowerCase().replace(/[_\-\s]+/g, " ").replace(/[()]/g, "");
      if (DATE_ALIASES.some(a => h.includes(a))) { dateColIdx = i; break; }
    }
  }
  // Fallback: first column whose first row looks like a date
  if (dateColIdx < 0 && lines.length >= 2) {
    const firstRow = lines[1].split(delimiter);
    for (let i = 0; i < firstRow.length; i++) {
      const val = firstRow[i].trim();
      if (/\d{4}[-/]\d{2}[-/]\d{2}/.test(val) || /\d{2}[-/]\d{2}[-/]\d{4}/.test(val)) {
        dateColIdx = i;
        break;
      }
    }
  }

  // Map columns to metrics
  const columnMappings: Array<{ colIdx: number; metric_type: string; unit: string; isTime?: boolean }> = [];
  let sourceColIdx = -1;

  for (let i = 0; i < headers.length; i++) {
    if (i === dateColIdx || i === timeColIdx) continue;
    const h = headers[i].toLowerCase().trim();
    if (["source", "app", "device", "fonte", "dispositivo"].includes(h)) {
      sourceColIdx = i;
      continue;
    }
    const mapping = resolveHeaderToMetric(headers[i]);
    if (mapping) {
      columnMappings.push({ colIdx: i, ...mapping });
    }
  }

  if (columnMappings.length === 0) return vitals;

  console.log(`[GenericCSV] File: ${fileName}, Source: ${source}, Date col: ${dateColIdx}(${headers[dateColIdx] ?? "-"}), Time col: ${timeColIdx}(${headers[timeColIdx] ?? "-"}), Mapped: ${columnMappings.map(m => `${headers[m.colIdx]}->${m.metric_type}`).join(", ")}`);

  // Blood pressure merge buckets
  const bpMap = new Map<string, BloodPressureBucket>();

  // Track per-metric counters for date-only files: spread duplicates across the day
  const sameTsCounters = new Map<string, number>();

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim());
    let dateRaw = dateColIdx >= 0 ? cols[dateColIdx] : undefined;
    const timeRaw = timeColIdx >= 0 ? cols[timeColIdx] : undefined;

    // Combine date + separate time column when both present
    if (dateRaw && timeRaw && !/[T\s]\d{1,2}:/.test(dateRaw)) {
      dateRaw = `${dateRaw} ${timeRaw}`;
    }

    // First try epoch (Mi Band / Zepp / Huawei pattern: numeric column "time" in ms)
    let parsed: Date | null = null;
    if (dateRaw) {
      parsed = tryParseEpoch(dateRaw);
    }
    if (!parsed) {
      parsed = parseDateFlexible(dateRaw);
    }
    if (!parsed) continue; // Skip rows we can't date — better than fake "now"
    const isDateOnly = !!dateRaw && !/\d{1,2}:\d{2}/.test(dateRaw) && !/^-?\d{10,}$/.test(dateRaw.trim());
    const rowSource = sourceColIdx >= 0 && cols[sourceColIdx] ? cols[sourceColIdx] : source;

    for (const m of columnMappings) {
      if (!cols[m.colIdx]) continue;
      const rawValue = parseGenericCsvValue(cols[m.colIdx], m.isTime);
      const value = sanitizeGenericValue(rawValue, m.metric_type);
      if (value == null) continue;

      // For date-only rows, spread same-day duplicates by adding seconds offset per metric
      let recorded_at: string;
      if (isDateOnly) {
        const dayKey = `${m.metric_type}|${parsed.toISOString().slice(0, 10)}`;
        const offset = sameTsCounters.get(dayKey) ?? 0;
        sameTsCounters.set(dayKey, offset + 1);
        const adjusted = new Date(parsed.getTime() + offset * 1000);
        recorded_at = adjusted.toISOString();
      } else {
        recorded_at = parsed.toISOString();
      }

      // Handle blood pressure merging
      if (m.metric_type === "blood_pressure_systolic") {
        const key = recorded_at.slice(0, 16);
        const entry = bpMap.get(key) || { date: recorded_at, source: rowSource };
        entry.systolic = value;
        bpMap.set(key, entry);
        continue;
      }
      if (m.metric_type === "blood_pressure_diastolic") {
        const key = recorded_at.slice(0, 16);
        const entry = bpMap.get(key) || { date: recorded_at, source: rowSource };
        entry.diastolic = value;
        bpMap.set(key, entry);
        continue;
      }

      // Skip calories (not stored in wearable_vitals currently)
      if (m.metric_type === "calories") continue;

      vitals.push({
        metric_type: m.metric_type,
        value: Math.round(value * 100) / 100,
        unit: m.unit,
        recorded_at,
        source: rowSource,
      });
    }
  }

  // Merge blood pressure
  pushMergedBloodPressure(bpMap, vitals);

  return vitals;
}

// =================== SLEEP-STAGE PER-MINUTE CSV PARSER ===================
// Handles files like: date,time,stage,hr,respiratory_rate
// where each row is one minute and stage ∈ {LIGHT, DEEP, REM, WAKE, AWAKE, ASLEEP}.
// Aggregates per "sleep night" (split sessions when gap > 90 min) and emits
// sleep_hours, sleep_deep, sleep_awake, sleep_efficiency, sleep_bpm, resp_rate.

function isSleepStageCsv(headerLine: string): boolean {
  const lower = headerLine.toLowerCase();
  const cols = lower.split(/[,;\t]/).map((c) => c.trim());
  const hasStage = cols.some((c) => c === "stage" || c === "sleep_stage" || c === "estagio" || c === "estágio");
  const hasDate = cols.some((c) => DATE_ALIASES.includes(c));
  return hasStage && hasDate;
}

function parseSleepStageCsv(text: string, fileName: string): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const lines = text.replace(/^\uFEFF/, "").split("\n").filter((l) => l.trim());
  if (lines.length < 2) return vitals;

  const delimiter = detectDelimiter(lines[0]);
  const headers = lines[0].split(delimiter).map((h) => h.trim().toLowerCase().replace(/^\uFEFF/, ""));

  const findIdx = (...names: string[]) => headers.findIndex((h) => names.includes(h));
  const dateIdx = findIdx("date", "data", "day", "dia");
  const timeIdx = findIdx("time", "hora", "hour", "clock");
  const stageIdx = findIdx("stage", "sleep_stage", "estagio", "estágio");
  const hrIdx = findIdx("hr", "heart_rate", "bpm", "pulse");
  const respIdx = findIdx("respiratory_rate", "resp_rate", "breathing_rate", "rr");

  if (dateIdx < 0 || stageIdx < 0) return vitals;

  type Row = { ts: Date; stage: string; hr: number | null; resp: number | null };
  const rows: Row[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim());
    const dateRaw = cols[dateIdx];
    const timeRaw = timeIdx >= 0 ? cols[timeIdx] : "";
    if (!dateRaw) continue;
    const ts = parseDateFlexible(timeRaw ? `${dateRaw} ${timeRaw}` : dateRaw);
    if (!ts) continue;
    const stage = (cols[stageIdx] || "").toUpperCase();
    if (!stage) continue;
    const hr = hrIdx >= 0 ? toNumber(cols[hrIdx]) : null;
    const resp = respIdx >= 0 ? toNumber(cols[respIdx]) : null;
    rows.push({ ts, stage, hr, resp });
  }
  if (!rows.length) return vitals;

  rows.sort((a, b) => a.ts.getTime() - b.ts.getTime());

  // Split into sessions when gap > 90 min
  const sessions: Row[][] = [];
  let current: Row[] = [];
  for (const r of rows) {
    if (current.length === 0) {
      current.push(r);
    } else {
      const gapMin = (r.ts.getTime() - current[current.length - 1].ts.getTime()) / 60000;
      if (gapMin > 90) {
        sessions.push(current);
        current = [r];
      } else {
        current.push(r);
      }
    }
  }
  if (current.length) sessions.push(current);

  const source = fileName.toLowerCase().includes("sleep") ? "Sleep Stages" : detectSource(fileName, headers);

  for (const session of sessions) {
    if (session.length < 5) continue; // ignore tiny sessions

    const start = session[0].ts;
    const recorded_at = start.toISOString();

    let asleepMin = 0, deepMin = 0, remMin = 0, lightMin = 0, awakeMin = 0;
    let hrSum = 0, hrCount = 0;
    let respSum = 0, respCount = 0;

    for (const r of session) {
      const s = r.stage;
      const isAwake = s === "WAKE" || s === "AWAKE";
      if (isAwake) awakeMin++;
      else {
        asleepMin++;
        if (s === "DEEP") deepMin++;
        else if (s === "REM") remMin++;
        else if (s === "LIGHT") lightMin++;
      }
      if (r.hr != null && r.hr > 20 && r.hr < 220 && !isAwake) {
        hrSum += r.hr; hrCount++;
      }
      if (r.resp != null && r.resp > 3 && r.resp < 60) {
        respSum += r.resp; respCount++;
      }
    }

    const totalMin = asleepMin + awakeMin;
    if (totalMin < 5) continue;

    const push = (metric_type: string, value: number, unit: string) => {
      vitals.push({ metric_type, value: Math.round(value * 100) / 100, unit, recorded_at, source });
    };

    push("sleep_hours", asleepMin / 60, "h");
    if (deepMin > 0) push("sleep_deep", deepMin / 60, "h");
    if (awakeMin > 0) push("sleep_awake", awakeMin / 60, "h");
    push("sleep_efficiency", (asleepMin / totalMin) * 100, "%");
    if (hrCount > 0) push("sleep_bpm", hrSum / hrCount, "bpm");
    if (respCount > 0) push("resp_rate", respSum / respCount, "brpm");
  }

  console.log(`[SleepStageCSV] ${fileName}: ${sessions.length} sessions → ${vitals.length} vitals`);
  return vitals;
}

// =================== AUTOSLEEP CSV PARSER ===================

function isAutoSleepCsv(headerLine: string): boolean {
  const lower = headerLine.toLowerCase();
  return (
    (lower.includes("asleep") || lower.includes("temposono")) &&
    (lower.includes("efficiency") || lower.includes("efici")) &&
    (lower.includes("quality") || lower.includes("qualid") || lower.includes("sleepbpm") || lower.includes("bpmsono") || lower.includes("deep") || lower.includes("sonoprofundo"))
  );
}

function parseAutoSleepCsv(text: string): ParsedVital[] {
  const vitals: ParsedVital[] = [];
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length < 2) return vitals;

  // Smart delimiter detection: AutoSleep PT uses ";" with "," as decimal
  // AutoSleep EN uses "," with "." as decimal
  // Try both and pick the one that gives reasonable column count
  let delimiter = ";";
  let headers = lines[0].split(";").map((h) => h.trim());
  
  if (headers.length < 5) {
    // Semicolon didn't work, try tab
    headers = lines[0].split("\t").map((h) => h.trim());
    if (headers.length >= 5) {
      delimiter = "\t";
    } else {
      // Fall back to comma
      delimiter = ",";
      headers = lines[0].split(",").map((h) => h.trim());
    }
  }

  // Build column index map supporting multiple aliases (EN + PT)
  const colIndexMulti = (...aliases: string[]): number => {
    for (const alias of aliases) {
      const idx = headers.findIndex((h) => h.toLowerCase() === alias.toLowerCase());
      if (idx >= 0) return idx;
    }
    // Fuzzy: check if header contains the alias
    for (const alias of aliases) {
      const idx = headers.findIndex((h) => h.toLowerCase().includes(alias.toLowerCase()));
      if (idx >= 0) return idx;
    }
    return -1;
  };

  // Column definitions: csvColumn -> { metric_type, unit }
  const mappings: Array<{ aliases: string[]; metric_type: string; unit: string }> = [
    { aliases: ["Asleep", "TempoSono"], metric_type: "sleep_hours", unit: "h" },
    { aliases: ["Quality", "Qualid", "Qualidade", "SleepQuality", "QualidadeSono", "QualidDeSono"], metric_type: "sleep_quality", unit: "h" },
    { aliases: ["Deep", "SonoProfundo"], metric_type: "sleep_deep", unit: "h" },
    { aliases: ["Efficiency", "Eficiência", "Eficiencia"], metric_type: "sleep_efficiency", unit: "%" },
    { aliases: ["SleepBPM", "BPMsono", "BPMSono", "AverageSleepBPM", "AvgSleepBPM", "FCsono", "FCSono", "HeartRateSleep", "BPMDuranteSono", "SleepHR", "AverageBPM"], metric_type: "sleep_bpm", unit: "bpm" },
    { aliases: ["WakingBPM", "BPMdia"], metric_type: "waking_bpm", unit: "bpm" },
    { aliases: ["HRV"], metric_type: "hrv", unit: "ms" },
    { aliases: ["SpO2Avg", "SpO2Méd", "SpO2Med"], metric_type: "sleep_spo2", unit: "%" },
    { aliases: ["RespAvg", "RespMéd", "RespMed"], metric_type: "resp_rate", unit: "brpm" },
    { aliases: ["Awake", "TempoDeEsperto", "TempoDeSperto", "TempoAcordado"], metric_type: "sleep_awake", unit: "h" },
  ];

  // Also capture Avg7 columns
  const avg7Mappings: Array<{ aliases: string[]; metric_type: string; unit: string }> = [
    { aliases: ["AsleepAvg7", "MédTempoSono7", "MedTempoSono7"], metric_type: "sleep_hours", unit: "h" },
    { aliases: ["QualityAvg7", "MédQualid7", "MedQualid7"], metric_type: "sleep_quality", unit: "h" },
    { aliases: ["DeepAvg7", "MédSonoProfundo7", "MedSonoProfundo7"], metric_type: "sleep_deep", unit: "h" },
    { aliases: ["EfficiencyAvg7", "MédEficiência7", "MedEficiencia7"], metric_type: "sleep_efficiency", unit: "%" },
    { aliases: ["SleepBPMAvg7", "MédBPMsono7", "MedBPMsono7"], metric_type: "sleep_bpm", unit: "bpm" },
    { aliases: ["WakingBPMAvg7", "MédBPMdia7", "MedBPMdia7"], metric_type: "waking_bpm", unit: "bpm" },
    { aliases: ["HRVAvg7", "MédHRV7", "MedHRV7"], metric_type: "hrv", unit: "ms" },
  ];

  const dateColIdx = colIndexMulti("ISO8601", "FromDate", "DataInício", "DataInicio");
  if (dateColIdx < 0) return vitals;

  // Parse time values like "7:32" (hours:minutes) to decimal hours
  function parseTimeToHours(val: string): number | null {
    const trimmed = val.trim();
    // "7:32:15" or "7:32" format (HH:MM:SS or HH:MM)
    const timeMatch = trimmed.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
    if (timeMatch) {
      const h = parseInt(timeMatch[1]);
      const m = parseInt(timeMatch[2]);
      const s = timeMatch[3] ? parseInt(timeMatch[3]) : 0;
      return h + m / 60 + s / 3600;
    }
    // Handle comma as decimal separator (common in PT locale)
    const num = toNumber(trimmed.replace(",", "."));
    return num;
  }

  // Parse numeric values with locale-aware decimal handling
  function parseLocalNumber(val: string): number | null {
    const trimmed = val.trim();
    if (!trimmed) return null;
    // Replace comma with dot for decimal
    const normalized = trimmed.replace(",", ".");
    const num = parseFloat(normalized);
    return Number.isFinite(num) ? num : null;
  }

  // Sanity check for parsed values
  function sanitizeValue(value: number | null, metric_type: string): number | null {
    if (value == null) return null;
    switch (metric_type) {
      case "sleep_hours":
      case "sleep_quality":
      case "sleep_deep":
      case "sleep_awake":
        return value >= 0 && value <= 24 ? value : null;
      case "sleep_efficiency":
        return value >= 0 && value <= 100 ? value : null;
      case "sleep_bpm":
      case "waking_bpm":
        return value >= 20 && value <= 300 ? value : null;
      case "hrv":
        return value >= 0 && value <= 500 ? value : null;
      case "sleep_spo2":
        return value >= 50 && value <= 100 ? value : null;
      case "resp_rate":
        return value >= 3 && value <= 60 ? value : null;
      default:
        return value;
    }
  }

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim());
    const dateRaw = cols[dateColIdx];
    if (!dateRaw) continue;

    const recorded_at = toIsoDate(dateRaw);

    // Process main metrics
    for (const m of mappings) {
      const idx = colIndexMulti(...m.aliases);
      if (idx < 0 || !cols[idx]) continue;

      const isTimeBased = ["h"].includes(m.unit);
      const rawValue = isTimeBased ? parseTimeToHours(cols[idx]) : (m.unit === "%" ? parseLocalNumber(cols[idx]) : parseLocalNumber(cols[idx]));
      const value = sanitizeValue(rawValue, m.metric_type);
      if (value == null) continue;

      vitals.push({
        metric_type: m.metric_type,
        value: Math.round(value * 100) / 100,
        unit: m.unit,
        recorded_at,
        source: "AutoSleep",
      });
    }

    // Process Avg7 metrics
    for (const m of avg7Mappings) {
      const idx = colIndexMulti(...m.aliases);
      if (idx < 0 || !cols[idx]) continue;

      const isTimeBased = ["h"].includes(m.unit);
      const rawValue = isTimeBased ? parseTimeToHours(cols[idx]) : parseLocalNumber(cols[idx]);
      const value = sanitizeValue(rawValue, m.metric_type);
      if (value == null) continue;

      vitals.push({
        metric_type: m.metric_type,
        value: Math.round(value * 100) / 100,
        unit: m.unit,
        recorded_at,
        source: "AutoSleep Avg7",
      });
    }
  }

  return vitals;
}

// =================== FILE CONTENT ROUTER ===================

function parseFileContent(text: string, fileName: string): ParsedVital[] {
  const lower = fileName.toLowerCase();

  // CSV files
  if (lower.endsWith(".csv")) {
    // Check if AutoSleep CSV first
    const firstLine = (text.replace(/^\uFEFF/, "").split("\n")[0]) || "";
    if (isAutoSleepCsv(firstLine)) {
      return parseAutoSleepCsv(text);
    }
    if (isSleepStageCsv(firstLine)) {
      return parseSleepStageCsv(text, fileName);
    }
    return parseGenericCsv(text, fileName);
  }

  // XML files
  if (lower.endsWith(".xml")) {
    if (text.includes("ClinicalDocument") || lower.includes("cda")) {
      try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(text, "text/xml");
        if (!doc.querySelector("parsererror")) {
          return parseCdaXml(doc);
        }
      } catch { /* fall through */ }
    }

    const sample = text.slice(0, 20000).toLowerCase();
    if (
      sample.includes("<healthdata") ||
      sample.includes("hkquantitytypeidentifier") ||
      sample.includes("hkcategorytypeidentifier") ||
      sample.includes("<record") ||
      lower.includes("exportar.xml") ||
      lower.includes("export.xml")
    ) {
      return parseAppleHealthChunked(text);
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
    } catch { /* fall through */ }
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
  const folderRef = useRef<HTMLInputElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [parsed, setParsed] = useState<ParsedVital[]>([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [parsing, setParsing] = useState(false);
  const [fileNames, setFileNames] = useState<string[]>([]);

  useEffect(() => {
    if (folderRef.current) {
      folderRef.current.setAttribute("webkitdirectory", "");
      folderRef.current.setAttribute("directory", "");
    }
  }, []);

  const processFileEntries = async (
    entries: { name: string; getBytes: () => Promise<Uint8Array> }[],
  ): Promise<{ names: string[]; records: ParsedVital[]; parseErrors: string[] }> => {
    const names: string[] = [];
    let allRecords: ParsedVital[] = [];
    const parseErrors: string[] = [];

    for (const entry of entries) {
      const lower = entry.name.toLowerCase();
      if (lower.includes("__macosx") || lower.includes(".ds_store") || lower.includes("metadata") || lower.endsWith(".gpx") || lower.endsWith(".json")) continue;
      if (!lower.endsWith(".xml") && !lower.endsWith(".csv")) continue;
      if (lower.includes("workout-routes") || lower.includes("route_")) continue;

      const shortName = entry.name.split("/").pop() || entry.name;
      names.push(shortName);

      try {
        const bytes = await entry.getBytes();
        console.log(`[VitalsImporter] Processing: ${shortName} (${(bytes.length / 1024 / 1024).toFixed(1)} MB)`);

        const isLikelyAppleMainXml =
          lower.endsWith(".xml") &&
          (lower.includes("exportar.xml") || lower.includes("export.xml") || lower.includes("healthdata"));

        if (isLikelyAppleMainXml && bytes.length > 25 * 1024 * 1024) {
          console.log(`[VitalsImporter] Large Apple Health XML detected. Streaming parse mode enabled.`);
          const records = parseAppleHealthFromBytes(bytes);
          console.log(`[VitalsImporter] Found ${records.length} records in ${shortName} (streaming)`);
          allRecords = allRecords.concat(records);
          continue;
        }

        const text = decodeFileText(bytes);

        if (!text || text.length < 10) {
          console.warn(`[VitalsImporter] Empty or tiny content for ${shortName}`);
          parseErrors.push(shortName);
          continue;
        }

        console.log(`[VitalsImporter] Text length: ${(text.length / 1024 / 1024).toFixed(1)} MB for ${shortName}`);

        let records: ParsedVital[] = [];
        try {
          records = parseFileContent(text, entry.name);
        } catch {
          if (lower.includes("exportar") || lower.includes("export") || text.slice(0, 5000).toLowerCase().includes("<healthdata")) {
            console.log(`[VitalsImporter] Primary parse failed, trying chunked fallback for ${shortName}`);
            records = parseAppleHealthChunked(text);
          }
        }

        console.log(`[VitalsImporter] Found ${records.length} records in ${shortName}`);
        allRecords = allRecords.concat(records);
      } catch (err) {
        console.warn(`[VitalsImporter] Error processing ${shortName}:`, err);
        parseErrors.push(shortName);
      }
    }

    return { names, records: allRecords, parseErrors };
  };

  const processSelectedFiles = async (selectedFiles: File[]) => {
    if (!selectedFiles.length) return;
    setParsing(true);

    try {
      let allNames: string[] = [];
      let allRecords: ParsedVital[] = [];
      let parseErrors: string[] = [];

      for (const file of selectedFiles) {
        const relativeName = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        console.log(`[VitalsImporter] File: ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`);

        if (file.name.toLowerCase().endsWith(".zip")) {
          const zip = await JSZip.loadAsync(file);
          const entries: { name: string; getBytes: () => Promise<Uint8Array> }[] = [];
          const zipEntryMap = new Map<string, JSZip.JSZipObject>();

          zip.forEach((relativePath, zipEntry) => {
            if (!zipEntry.dir) {
              zipEntryMap.set(relativePath, zipEntry);
              entries.push({
                name: relativePath,
                getBytes: async () => {
                  try {
                    return await zipEntry.async("uint8array");
                  } catch (e) {
                    console.warn(`[VitalsImporter] uint8array failed for ${relativePath}, trying string...`);
                    const str = await zipEntry.async("string");
                    return new TextEncoder().encode(str);
                  }
                },
              });
            }
          });

          console.log(`[VitalsImporter] ZIP contains ${entries.length} entries`);
          const xmlEntries = entries.filter(e => {
            const l = e.name.toLowerCase();
            return (l.endsWith(".xml") || l.endsWith(".csv")) && !l.includes("__macosx");
          });
          console.log(`[VitalsImporter] Processable files: ${xmlEntries.length}`);

          const { names, records, parseErrors: fileErrors } = await processFileEntries(entries);
          allNames.push(`${file.name} (${names.length} arquivos)`);
          allRecords = allRecords.concat(records);
          parseErrors = parseErrors.concat(fileErrors);
        } else {
          const lowerName = file.name.toLowerCase();
          const isLargeXml = lowerName.endsWith(".xml") && file.size > LARGE_XML_STREAM_THRESHOLD;
          const isAppleMainXml =
            lowerName.includes("exportar.xml") ||
            lowerName.includes("export.xml") ||
            lowerName.includes("healthdata");
          const isCdaXml = lowerName.includes("export_cda") || lowerName.includes("cda");

          if (isLargeXml && isAppleMainXml) {
            const shortName = relativeName.split("/").pop() || relativeName;
            allNames.push(shortName);
            console.log(`[VitalsImporter] Streaming large file from disk: ${shortName} (${(file.size / 1024 / 1024).toFixed(1)} MB)`);
            try {
              const records = await parseAppleHealthFromBlob(file);
              console.log(`[VitalsImporter] Found ${records.length} records in ${shortName} (file stream)`);
              allRecords = allRecords.concat(records);
            } catch (err) {
              console.warn(`[VitalsImporter] Stream parse failed for ${shortName}:`, err);
              parseErrors.push(shortName);
            }
            continue;
          }

          if (isLargeXml && isCdaXml) {
            const shortName = relativeName.split("/").pop() || relativeName;
            console.log(`[VitalsImporter] Skipping huge CDA file to avoid browser memory crash: ${shortName}`);
            parseErrors.push(`${shortName} (ignorado - muito grande)`);
            continue;
          }

          const { names, records, parseErrors: fileErrors } = await processFileEntries([{
            name: relativeName,
            getBytes: async () => new Uint8Array(await file.arrayBuffer()),
          }]);
          allNames = allNames.concat(names);
          allRecords = allRecords.concat(records);
          parseErrors = parseErrors.concat(fileErrors);
        }
      }

      setParsing(false);
      setFileNames(allNames);

      console.log(`[VitalsImporter] Total records found: ${allRecords.length}, errors: ${parseErrors.length}`);

      if (allRecords.length === 0) {
        const failedHint = parseErrors.length > 0 ? ` (${parseErrors.slice(0, 3).join(", ")}${parseErrors.length > 3 ? ", ..." : ""})` : "";
        toast({ title: "Nenhum registro encontrado", description: `Os arquivos não contêm dados de saúde reconhecidos${failedHint}. Verifique o console para detalhes.`, variant: "destructive" });
        return;
      }

      setParsed(allRecords);
      setDialogOpen(true);
    } catch (err: any) {
      setParsing(false);
      console.error("[VitalsImporter] Fatal error:", err);
      toast({ title: "Erro ao processar arquivo", description: err.message, variant: "destructive" });
    }

    if (fileRef.current) fileRef.current.value = "";
    if (folderRef.current) folderRef.current.value = "";
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await processSelectedFiles(Array.from(files));
  };

  const handleFolderChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await processSelectedFiles(Array.from(files));
  };

  // =================== DEDUPLICATION + IMPORT ===================
  const handleImport = async () => {
    if (!user || !selectedPatientId || parsed.length === 0) return;

    setImporting(true);
    setImportProgress(0);

    // Deduplicate: fetch existing recorded_at + metric_type combos
    let existingKeys = new Set<string>();
    try {
      const { data: existing } = await supabase
        .from("wearable_vitals")
        .select("metric_type, recorded_at")
        .eq("user_id", user.id)
        .eq("patient_id", selectedPatientId);

      if (existing) {
        existingKeys = new Set(
          existing.map((r: any) => `${r.metric_type}|${r.recorded_at}`)
        );
      }
    } catch {
      console.warn("[VitalsImporter] Could not fetch existing records for dedup");
    }

    const dedupedParsed = parsed.filter((v) => {
      const key = `${v.metric_type}|${v.recorded_at}`;
      return !existingKeys.has(key);
    });

    if (dedupedParsed.length === 0) {
      setImporting(false);
      toast({ title: "Todos os registros já existem", description: "Nenhum novo registro para importar.", variant: "default" });
      setDialogOpen(false);
      setParsed([]);
      return;
    }

    const skipped = parsed.length - dedupedParsed.length;

    const rows = dedupedParsed.map((v) => ({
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
      const skipMsg = skipped > 0 ? ` (${skipped} duplicados ignorados)` : "";
      toast({ title: "Importação concluída!", description: `${rows.length} registros importados com sucesso${skipMsg}.` });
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

      <input
        ref={folderRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFolderChange}
      />

      <div className="flex items-center gap-1">
        <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={!selectedPatientId || parsing}>
          {parsing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
          Importar Arquivo
        </Button>
        <Button variant="outline" onClick={() => folderRef.current?.click()} disabled={!selectedPatientId || parsing}>
          {parsing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FolderOpen className="h-4 w-4 mr-2" />}
          Importar Pasta
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setHelpOpen(true)}>
          <HelpCircle className="h-4 w-4" />
        </Button>
      </div>

      {/* Help dialog */}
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
                      <li>Salve o arquivo e <strong className="text-foreground">descompacte o ZIP</strong> no seu computador</li>
                      <li>Clique em <strong className="text-foreground">Importar Pasta</strong> e selecione a pasta extraída</li>
                    </ol>
                    <div className="p-3 rounded-lg bg-accent/50 border border-accent space-y-1 my-2">
                      <p className="text-xs font-medium text-foreground flex items-center gap-1">
                        <Archive className="h-3 w-3" /> Fluxo recomendado
                      </p>
                      <p className="text-xs">
                        Para arquivos grandes, use <strong>Importar Pasta</strong> após descompactar para maior estabilidade.
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-1">
                      <p className="text-xs font-medium text-foreground">Arquivos na pasta exportada:</p>
                      <ul className="text-xs space-y-1">
                        <li>📄 <strong>exportar.xml</strong> — Arquivo principal com todos os sinais vitais</li>
                        <li>📄 <strong>export_cda.xml</strong> — Dados clínicos em formato CDA</li>
                        <li>📁 <strong>electrocardiograms/</strong> — CSVs de ECG do Apple Watch</li>
                        <li>📁 <strong>workout-routes/</strong> — Rotas GPS (ignorado)</li>
                      </ul>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="autosleep">
                <AccordionTrigger className="text-sm font-medium">
                  <span className="flex items-center gap-2">
                    <Moon className="h-4 w-4" /> AutoSleep (Monitoramento de Sono)
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <ol className="list-decimal pl-4 space-y-2">
                      <li>Abra o app <strong className="text-foreground">AutoSleep</strong> no iPhone</li>
                      <li>Toque no ícone de <strong className="text-foreground">Configurações</strong> (engrenagem)</li>
                      <li>Selecione <strong className="text-foreground">"Export Data"</strong> ou <strong className="text-foreground">"Exportar Dados"</strong></li>
                      <li>Escolha <strong className="text-foreground">"History"</strong> para exportar todo o histórico</li>
                      <li>Selecione o período desejado e exporte como <strong className="text-foreground">CSV</strong></li>
                      <li>Importe o arquivo <strong className="text-foreground">.csv</strong> aqui no sistema</li>
                    </ol>
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-1">
                      <p className="text-xs font-medium text-foreground">Métricas importadas:</p>
                      <ul className="text-xs space-y-1">
                        <li>😴 Horas de Sono, Qualidade, Sono Profundo, Eficiência</li>
                        <li>❤️ FC durante o sono, FC ao despertar, HRV</li>
                        <li>🫁 SpO2 médio, Frequência Respiratória</li>
                        <li>📊 Médias de 7 dias (quando disponíveis)</li>
                      </ul>
                    </div>
                    <div className="p-3 rounded-lg bg-accent/50 border border-accent space-y-1">
                      <p className="text-xs font-medium text-foreground">💡 Duplicados são ignorados</p>
                      <p className="text-xs">
                        Se você importar o mesmo CSV novamente, os registros já existentes serão ignorados automaticamente.
                      </p>
                    </div>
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
                        <p className="text-xs">AutoSleep, Oura, Garmin, Fitbit, WHOOP, Withings, Polar, e qualquer CSV com cabeçalhos de saúde</p>
                      </div>
                       <div className="p-2 rounded bg-muted/50">
                         <p className="font-medium text-foreground text-xs">Pasta extraída</p>
                         <p className="text-xs">Seleção de diretório completo com XML/CSV</p>
                       </div>
                    </div>
                    <p className="text-xs">
                      Dados lidos: FC, Passos, Peso, PA, SpO2, Temperatura, Glicemia, Sono (duração, qualidade, profundo, eficiência), HRV, Respiração e mais. O sistema detecta automaticamente o formato e a fonte.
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
              {(() => {
                const sources = [...new Set(parsed.map(v => v.source))];
                return sources.length > 0 && (
                  <div className="flex flex-wrap gap-1 ml-auto">
                    {sources.slice(0, 3).map(s => (
                      <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                    ))}
                    {sources.length > 3 && <Badge variant="outline" className="text-xs">+{sources.length - 3}</Badge>}
                  </div>
                );
              })()}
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
