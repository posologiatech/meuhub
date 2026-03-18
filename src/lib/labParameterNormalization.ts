/**
 * Smart normalization and categorization of lab parameters.
 *
 * Goals:
 * 1. Normalize parameter names so "GLICOSE (EM JEJUM)", "Glicose (em jejum)",
 *    "Glicose em jejum", "glicose em jejum" all map to the same canonical name.
 * 2. Detect stratified exams (e.g. "Curva Glicêmica") where multiple timed
 *    measurements belong together.
 * 3. Classify parameters into clinical areas (Bioquímicos, Hematológicos, etc.)
 */

// ─── 1. Normalization ─────────────────────────────────────────────────────────

/** Remove accents, extra spaces, normalize case */
function sanitize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[()[\]{}]/g, " ")
    .replace(/[,;:.\-_/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Map of canonical keys → display name.
 * The key is a sanitized token pattern; we match by checking if the sanitized
 * parameter name contains / matches these patterns.
 *
 * Order matters – more specific patterns first.
 */
const CANONICAL_PATTERNS: [RegExp, string][] = [
  // ── Stratified / timed glucose ──
  [/glicos\w*\s*(basal|jejum|0\s*min)/, "Glicose (Jejum)"],
  [/glicemia\s*(basal|jejum|de?\s*jejum)/, "Glicose (Jejum)"],
  [/glicos\w*\s*em\s*jejum/, "Glicose (Jejum)"],
  [/glicos\w*\s*\.?\s*30\s*min/, "Glicose 30 min"],
  [/glicos\w*\s*\.?\s*60\s*min/, "Glicose 60 min"],
  [/glicos\w*\s*\.?\s*90\s*min/, "Glicose 90 min"],
  [/glicos\w*\s*\.?\s*120\s*min/, "Glicose 120 min"],
  [/glicos\w*\s*\.?\s*180\s*min/, "Glicose 180 min"],
  [/glicemia\s*\.?\s*30\s*min/, "Glicose 30 min"],
  [/glicemia\s*\.?\s*60\s*min/, "Glicose 60 min"],
  [/glicemia\s*\.?\s*90\s*min/, "Glicose 90 min"],
  [/glicemia\s*\.?\s*120\s*min/, "Glicose 120 min"],
  [/glicemia\s*\.?\s*180\s*min/, "Glicose 180 min"],
  [/glicemia\s*media\s*estimad/, "Glicemia Média Estimada"],
  [/hemoglobina\s*glicad|hba1c|hb\s*glicad/, "Hemoglobina Glicada (HbA1c)"],
  // Generic glucose (no qualifier) – maps to Jejum since standalone glucose is fasting
  [/^glicos[ea]$/, "Glicose (Jejum)"],
  [/^glicemia$/, "Glicose (Jejum)"],

  // ── Lipids ──
  [/colesterol\s*total/, "Colesterol Total"],
  [/colesterol\s*hdl|hdl\s*colesterol|hdl/, "HDL Colesterol"],
  [/colesterol\s*ldl|ldl\s*colesterol|ldl/, "LDL Colesterol"],
  [/colesterol\s*vldl|vldl/, "VLDL Colesterol"],
  [/colesterol\s*nao\s*hdl/, "Colesterol não-HDL"],
  [/triglicerid|trigliceride/, "Triglicerídeos"],

  // ── Renal ──
  [/creatinina/, "Creatinina"],
  [/ureia/, "Ureia"],
  [/acido\s*urico/, "Ácido Úrico"],
  [/taxa\s*de\s*filtracao|tfg|clearance\s*creatinina/, "TFG (Clearance)"],

  // ── Hepatic ──
  [/tgo|aspartato\s*amino|ast/, "TGO (AST)"],
  [/tgp|alanina\s*amino|alt/, "TGP (ALT)"],
  [/gama\s*gt|ggt|gamma\s*gt/, "Gama GT"],
  [/fosfatase\s*alcalina/, "Fosfatase Alcalina"],
  [/bilirrubina\s*total/, "Bilirrubina Total"],
  [/bilirrubina\s*direta/, "Bilirrubina Direta"],
  [/bilirrubina\s*indireta/, "Bilirrubina Indireta"],
  [/albumina/, "Albumina"],
  [/proteinas?\s*totais/, "Proteínas Totais"],

  // ── Electrolytes / Minerals ──
  [/sodio|na\+/, "Sódio"],
  [/potassio|k\+/, "Potássio"],
  [/calcio\s*(ionic|ioniz)/, "Cálcio Iônico"],
  [/calcio\s*total|calcio$/, "Cálcio"],
  [/magnesio/, "Magnésio"],
  [/fosforo/, "Fósforo"],
  [/ferro\s*serico|ferro$/, "Ferro Sérico"],
  [/ferritina/, "Ferritina"],
  [/transferrina/, "Transferrina"],
  [/sat.*transferrina|indice.*saturacao/, "Índice de Saturação de Transferrina"],

  // ── CBC / Hemogram ──
  [/hemoglobina(?!\s*glic)/, "Hemoglobina"],
  [/hematocrito/, "Hematócrito"],
  [/hemacias|eritrocitos/, "Hemácias"],
  [/vcm|volume\s*corpuscular\s*medio/, "VCM"],
  [/hcm|hemoglobina\s*corpuscular\s*medi/, "HCM"],
  [/chcm|conc.*hemoglobina\s*corpusc/, "CHCM"],
  [/rdw/, "RDW"],
  [/leucocitos\s*totais|leucocitos$/, "Leucócitos"],
  [/neutrofilos/, "Neutrófilos"],
  [/linfocitos/, "Linfócitos"],
  [/monocitos/, "Monócitos"],
  [/eosinofilos/, "Eosinófilos"],
  [/basofilos/, "Basófilos"],
  [/plaquetas/, "Plaquetas"],
  [/reticulocitos/, "Reticulócitos"],

  // ── Coagulation ──
  [/tempo\s*de\s*protrombina|tp\b|inr/, "TP / INR"],
  [/ttpa|tempo.*tromboplastina/, "TTPA"],
  [/fibrinogenio/, "Fibrinogênio"],

  // ── Thyroid ──
  [/tsh/, "TSH"],
  [/t4\s*livre/, "T4 Livre"],
  [/t3\s*livre/, "T3 Livre"],
  [/t4\s*total/, "T4 Total"],
  [/t3\s*total/, "T3 Total"],
  [/anti\s*tpo/, "Anti-TPO"],
  [/anti\s*tireoglobulina/, "Anti-Tireoglobulina"],

  // ── Hormones ──
  [/insulina\s*(basal|jejum)?/, "Insulina"],
  [/cortisol/, "Cortisol"],
  [/testosterona\s*total/, "Testosterona Total"],
  [/testosterona\s*livre/, "Testosterona Livre"],
  [/estradiol/, "Estradiol"],
  [/progesterona/, "Progesterona"],
  [/prolactina/, "Prolactina"],
  [/lh\b/, "LH"],
  [/fsh\b/, "FSH"],
  [/dhea|dehidroepiandrosterona/, "DHEA-S"],
  [/pth|paratormonio/, "PTH"],

  // ── Vitamins ──
  [/vitamina\s*d|25.*hidroxi.*vitamina|colecalciferol/, "Vitamina D"],
  [/vitamina\s*b12|cobalamina/, "Vitamina B12"],
  [/acido\s*folico|folato/, "Ácido Fólico"],

  // ── Inflammatory / Immunology ──
  [/pcr|proteina\s*c\s*reativ/, "PCR (Proteína C Reativa)"],
  [/vhs|velocidade.*hemossedimentacao/, "VHS"],
  [/fator\s*reumatoide/, "Fator Reumatóide"],
  [/anti\s*nuclear|fan\b|fator\s*antinuclear/, "FAN"],

  // ── Tumor markers ──
  [/psa\s*total/, "PSA Total"],
  [/psa\s*livre/, "PSA Livre"],
  [/cea\b/, "CEA"],
  [/ca\s*125/, "CA 125"],
  [/ca\s*19.*9/, "CA 19-9"],
  [/alfa\s*feto\s*proteina|afp/, "Alfafetoproteína"],

  // ── Urine ──
  [/microalbuminuria|albumina\s*urinaria/, "Microalbuminúria"],
];

/**
 * Given a raw parameter name from the database, return a canonical display name.
 * If no pattern matches, the original is title-cased.
 */
export function normalizeParameterName(raw: string): string {
  const s = sanitize(raw);
  for (const [pattern, canonical] of CANONICAL_PATTERNS) {
    if (pattern.test(s)) return canonical;
  }
  // Fallback: title-case the original
  return raw.replace(/\b\w/g, (c) => c.toUpperCase()).trim();
}

// ─── 2. Stratified exam detection ─────────────────────────────────────────────

/**
 * Groups of parameters that form a single stratified exam.
 * Key = group display name, value = set of canonical names.
 */
const STRATIFIED_GROUPS: Record<string, string[]> = {
  "Curva Glicêmica": [
    "Glicose (Jejum)",
    "Glicose 30 min",
    "Glicose 60 min",
    "Glicose 90 min",
    "Glicose 120 min",
    "Glicose 180 min",
  ],
};

export interface StratifiedGroup {
  name: string;
  members: string[]; // canonical names that belong to this group
}

/**
 * Returns stratified groups that contain at least 2 of the given canonical names.
 */
export function detectStratifiedGroups(canonicalNames: string[]): StratifiedGroup[] {
  const set = new Set(canonicalNames);
  const groups: StratifiedGroup[] = [];
  for (const [name, members] of Object.entries(STRATIFIED_GROUPS)) {
    const found = members.filter((m) => set.has(m));
    if (found.length >= 2) {
      groups.push({ name, members: found });
    }
  }
  return groups;
}

// ─── 3. Clinical area classification ──────────────────────────────────────────

export type ClinicalArea =
  | "Bioquímicos"
  | "Hematológicos"
  | "Hormonais"
  | "Tireoide"
  | "Imunológicos"
  | "Coagulação"
  | "Vitaminas e Minerais"
  | "Marcadores Tumorais"
  | "Urinários"
  | "Outros";

const AREA_MAP: Record<string, ClinicalArea> = {
  // Bioquímicos
  "Glicose (Jejum)": "Bioquímicos",
  "Glicose": "Bioquímicos",
  "Glicose 30 min": "Bioquímicos",
  "Glicose 60 min": "Bioquímicos",
  "Glicose 90 min": "Bioquímicos",
  "Glicose 120 min": "Bioquímicos",
  "Glicose 180 min": "Bioquímicos",
  "Glicemia Média Estimada": "Bioquímicos",
  "Hemoglobina Glicada (HbA1c)": "Bioquímicos",
  "Colesterol Total": "Bioquímicos",
  "HDL Colesterol": "Bioquímicos",
  "LDL Colesterol": "Bioquímicos",
  "VLDL Colesterol": "Bioquímicos",
  "Colesterol não-HDL": "Bioquímicos",
  "Triglicerídeos": "Bioquímicos",
  "Creatinina": "Bioquímicos",
  "Ureia": "Bioquímicos",
  "Ácido Úrico": "Bioquímicos",
  "TFG (Clearance)": "Bioquímicos",
  "TGO (AST)": "Bioquímicos",
  "TGP (ALT)": "Bioquímicos",
  "Gama GT": "Bioquímicos",
  "Fosfatase Alcalina": "Bioquímicos",
  "Bilirrubina Total": "Bioquímicos",
  "Bilirrubina Direta": "Bioquímicos",
  "Bilirrubina Indireta": "Bioquímicos",
  "Albumina": "Bioquímicos",
  "Proteínas Totais": "Bioquímicos",
  "Insulina": "Bioquímicos",

  // Hematológicos
  "Hemoglobina": "Hematológicos",
  "Hematócrito": "Hematológicos",
  "Hemácias": "Hematológicos",
  "VCM": "Hematológicos",
  "HCM": "Hematológicos",
  "CHCM": "Hematológicos",
  "RDW": "Hematológicos",
  "Leucócitos": "Hematológicos",
  "Neutrófilos": "Hematológicos",
  "Linfócitos": "Hematológicos",
  "Monócitos": "Hematológicos",
  "Eosinófilos": "Hematológicos",
  "Basófilos": "Hematológicos",
  "Plaquetas": "Hematológicos",
  "Reticulócitos": "Hematológicos",

  // Coagulação
  "TP / INR": "Coagulação",
  "TTPA": "Coagulação",
  "Fibrinogênio": "Coagulação",

  // Tireoide
  "TSH": "Tireoide",
  "T4 Livre": "Tireoide",
  "T3 Livre": "Tireoide",
  "T4 Total": "Tireoide",
  "T3 Total": "Tireoide",
  "Anti-TPO": "Tireoide",
  "Anti-Tireoglobulina": "Tireoide",

  // Hormonais
  "Cortisol": "Hormonais",
  "Testosterona Total": "Hormonais",
  "Testosterona Livre": "Hormonais",
  "Estradiol": "Hormonais",
  "Progesterona": "Hormonais",
  "Prolactina": "Hormonais",
  "LH": "Hormonais",
  "FSH": "Hormonais",
  "DHEA-S": "Hormonais",
  "PTH": "Hormonais",

  // Vitaminas e Minerais
  "Vitamina D": "Vitaminas e Minerais",
  "Vitamina B12": "Vitaminas e Minerais",
  "Ácido Fólico": "Vitaminas e Minerais",
  "Sódio": "Vitaminas e Minerais",
  "Potássio": "Vitaminas e Minerais",
  "Cálcio Iônico": "Vitaminas e Minerais",
  "Cálcio": "Vitaminas e Minerais",
  "Magnésio": "Vitaminas e Minerais",
  "Fósforo": "Vitaminas e Minerais",
  "Ferro Sérico": "Vitaminas e Minerais",
  "Ferritina": "Vitaminas e Minerais",
  "Transferrina": "Vitaminas e Minerais",
  "Índice de Saturação de Transferrina": "Vitaminas e Minerais",

  // Imunológicos
  "PCR (Proteína C Reativa)": "Imunológicos",
  "VHS": "Imunológicos",
  "Fator Reumatóide": "Imunológicos",
  "FAN": "Imunológicos",

  // Marcadores Tumorais
  "PSA Total": "Marcadores Tumorais",
  "PSA Livre": "Marcadores Tumorais",
  "CEA": "Marcadores Tumorais",
  "CA 125": "Marcadores Tumorais",
  "CA 19-9": "Marcadores Tumorais",
  "Alfafetoproteína": "Marcadores Tumorais",

  // Urinários
  "Microalbuminúria": "Urinários",
};

const AREA_ORDER: ClinicalArea[] = [
  "Bioquímicos",
  "Hematológicos",
  "Hormonais",
  "Tireoide",
  "Coagulação",
  "Vitaminas e Minerais",
  "Imunológicos",
  "Marcadores Tumorais",
  "Urinários",
  "Outros",
];

export function getParameterArea(canonicalName: string): ClinicalArea {
  return AREA_MAP[canonicalName] || "Outros";
}

export function getAreaOrder(): ClinicalArea[] {
  return AREA_ORDER;
}

const AREA_ICONS: Record<ClinicalArea, string> = {
  "Bioquímicos": "🧪",
  "Hematológicos": "🩸",
  "Hormonais": "⚗️",
  "Tireoide": "🦋",
  "Coagulação": "🩹",
  "Vitaminas e Minerais": "💊",
  "Imunológicos": "🛡️",
  "Marcadores Tumorais": "🔬",
  "Urinários": "🧫",
  "Outros": "📋",
};

export function getAreaIcon(area: ClinicalArea): string {
  return AREA_ICONS[area] || "📋";
}
