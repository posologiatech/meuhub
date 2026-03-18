/**
 * Smart normalization and categorization of lab parameters.
 *
 * Goals:
 * 1. Normalize parameter names so variations map to the same canonical name.
 * 2. Detect stratified exams (e.g. "Curva Glicêmica").
 * 3. Classify parameters into clinical areas.
 * 4. Detect and exclude imaging-derived measurements.
 */

// ─── 0. Helpers ───────────────────────────────────────────────────────────────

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

// ─── 1. Imaging / non-lab result detection ────────────────────────────────────

/**
 * Patterns that identify measurements from imaging exams (ultrasound, CT, MRI, etc.)
 * These should NOT appear in lab temporal charts.
 */
const IMAGING_PATTERNS: RegExp[] = [
  // Organ volumes
  /volume\s*(d[aoe]s?)?\s*(prostata|tireoide|figado|baco|rim|renal|hepatic|vesicul)/,
  /volume\s*(prostatic|tireoidian|hepatic|esplenic|renal|vesical)/,
  // Organ dimensions / measurements
  /\b(rim|renal)\s*(esquerdo|direito|[de])\b/,
  /\bdimenso?e?s?\s*(d[aoe]s?)?\s*(prostata|tireoide|figado|baco|rim|utero|ovario|vesicul)/,
  /\bdiametro\s*(d[aoe]s?)?\s*(aorta|cava|portal|renal|hepatic)/,
  /\bespessura\s*(d[aoe]s?)?\s*(parede|cortical|endometr|intima|miometr)/,
  // Specific imaging measurements
  /\b(lobo|istmo)\s*(direito|esquerdo|tireoid)/,
  /\bnodulo\s/,
  /\bcisto\s/,
  /\bparenchima\s/,
  /\bparenquima\s/,
  /\becogenicidade/,
  /\becotextura/,
  /\bcalice|pieloectasia|hidronefros|litias/,
  /\bfluxo\s*(doppler|vascular|sanguineo)/,
  /\bvias\s*biliares/,
  /\bvesicula\s*biliar/,
  /\bcolecist/,
  /\bindex\s*de\s*resistividade/,
  /\bir\s*(rim|renal)/,
  /\btextura\s*(homogenea|heterogenea)/,
  /\bcontornos\s*(regulares|irregulares)/,
  /\bmorfologi[ac]/,
  /\bpsa\s*densidade/,
  /\brelacao\s*cortico\s*medular/,
];

/**
 * Returns true if the raw parameter name looks like an imaging measurement
 * rather than a lab result.
 */
export function isImagingDerivedParameter(raw: string): boolean {
  const s = sanitize(raw);
  return IMAGING_PATTERNS.some((p) => p.test(s));
}

// ─── 2. Normalization ─────────────────────────────────────────────────────────

const CANONICAL_PATTERNS: [RegExp, string][] = [
  // ── Stratified / timed glucose ──
  [/glicos\w*\s*(basal|jejum|0\s*min)/, "Glicose (Jejum)"],
  [/glicemia\s*(basal|jejum|de?\s*jejum|em\s*jejum)/, "Glicose (Jejum)"],
  [/glicos\w*\s*em\s*jejum/, "Glicose (Jejum)"],
  [/glicos\w*\s*pos\s*prandial|glicemia\s*pos\s*prandial|glicos\w*\s*pp/, "Glicose Pós-Prandial"],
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
  // Generic glucose (no qualifier) – maps to Jejum
  [/^glicos[ea]$/, "Glicose (Jejum)"],
  [/^glicemia$/, "Glicose (Jejum)"],

  // ── Lipids ──
  [/colesterol\s*total/, "Colesterol Total"],
  [/colesterol\s*hdl|hdl\s*colesterol|\bhdl\b/, "HDL Colesterol"],
  [/colesterol\s*ldl|ldl\s*colesterol|\bldl\b/, "LDL Colesterol"],
  [/colesterol\s*vldl|vldl\s*colesterol|\bvldl\b/, "VLDL Colesterol"],
  [/colesterol\s*nao\s*hdl/, "Colesterol não-HDL"],
  [/triglicerid|trigliceride/, "Triglicerídeos"],
  [/lipoproteina\s*a|\blp\s*a\b|lipo\s*a/, "Lipoproteína (a)"],
  [/apolipoproteina\s*a|apo\s*a1|apo\s*a/, "Apolipoproteína A"],
  [/apolipoproteina\s*b|apo\s*b/, "Apolipoproteína B"],

  // ── Renal ──
  [/creatinina/, "Creatinina"],
  [/ureia/, "Ureia"],
  [/acido\s*urico/, "Ácido Úrico"],
  [/taxa\s*de\s*filtracao|tfg|clearance\s*creatinina/, "TFG (Clearance)"],
  [/cistatina\s*c/, "Cistatina C"],

  // ── Hepatic ──
  [/tgo|aspartato\s*amino\s*transferase|ast\b/, "TGO (AST)"],
  [/tgp|alanina\s*amino\s*transferase|alt\b/, "TGP (ALT)"],
  [/gama\s*gt|ggt|gamma\s*gt|gama\s*glutamil/, "Gama GT"],
  [/fosfatase\s*alcalina/, "Fosfatase Alcalina"],
  [/bilirrubina\s*total/, "Bilirrubina Total"],
  [/bilirrubina\s*direta/, "Bilirrubina Direta"],
  [/bilirrubina\s*indireta/, "Bilirrubina Indireta"],
  [/albumina/, "Albumina"],
  [/proteinas?\s*totais/, "Proteínas Totais"],
  [/globulinas?\s*total|globulina/, "Globulina"],
  [/relacao\s*a\s*g|relacao\s*albumina\s*globulina/, "Relação A/G"],
  [/desidrogenase\s*lact|ldh|lactato\s*desidrogenase/, "LDH"],
  [/amilase/, "Amilase"],
  [/lipase/, "Lipase"],

  // ── Muscular / Enzymes ──
  [/creatino\s*quinase|creatinoquinase|creatinofosfoquinase|cpk|ck\s*total|ck\b/, "CPK (Creatinoquinase)"],
  [/ck\s*mb|ckmb|creatino\s*quinase\s*mb/, "CK-MB"],
  [/troponina/, "Troponina"],
  [/mioglobina/, "Mioglobina"],

  // ── Electrolytes / Minerals ──
  [/sodio|na\+/, "Sódio"],
  [/potassio|k\+/, "Potássio"],
  [/cloro|cloreto/, "Cloro"],
  [/calcio\s*(ionic|ioniz)/, "Cálcio Iônico"],
  [/calcio\s*total|^calcio$/, "Cálcio"],
  [/magnesio/, "Magnésio"],
  [/fosforo/, "Fósforo"],
  [/ferro\s*serico|^ferro$/, "Ferro Sérico"],
  [/ferritina/, "Ferritina"],
  [/transferrina(?!\s*satur)/, "Transferrina"],
  [/sat.*transferrina|indice.*saturacao\s*transferr|capacidade.*fixacao.*ferro|tibc|ctlf/, "Índice de Saturação de Transferrina"],
  [/zinco/, "Zinco"],
  [/cobre/, "Cobre"],
  [/selenio/, "Selênio"],
  [/manganes/, "Manganês"],
  [/litio/, "Lítio"],
  [/bicarbonato|hco3/, "Bicarbonato"],

  // ── CBC / Hemograma ──
  [/hemoglobina(?!\s*glic)(?!\s*corp)/, "Hemoglobina"],
  [/hematocrito/, "Hematócrito"],
  [/hemacias|eritrocitos|globulos\s*vermelhos/, "Hemácias"],
  [/vcm|v\s*c\s*m|volume\s*corpuscular\s*medio/, "VCM"],
  [/c\s*h\s*c\s*m|chcm|concentracao\s*(de\s*)?(hemoglobina\s*)?corpuscular\s*medi/, "CHCM"],
  [/h\s*c\s*m|hcm|hemoglobina\s*corpuscular\s*medi/, "HCM"],
  [/r\s*d\s*w|rdw|amplitude\s*de\s*distribuicao|red\s*cell\s*distribution/, "RDW"],
  [/leucocitos\s*totais|leucocitos\s*$|^leucocitos|contagem\s*global\s*leuc|globulos\s*brancos/, "Leucócitos"],
  [/neutrofilos\s*segmentados|segmentados/, "Neutrófilos Segmentados"],
  [/neutrofilos\s*bastonetes|bastonetes/, "Bastonetes"],
  [/neutrofilos(?!\s*(segmentados|bastonetes))/, "Neutrófilos"],
  [/linfocitos\s*tipicos|linfocitos\s*$|^linfocitos/, "Linfócitos"],
  [/linfocitos\s*atipicos/, "Linfócitos Atípicos"],
  [/monocitos/, "Monócitos"],
  [/eosinofilos/, "Eosinófilos"],
  [/basofilos/, "Basófilos"],
  [/plaquetas|contagem\s*de\s*plaquetas/, "Plaquetas"],
  [/reticulocitos/, "Reticulócitos"],
  [/volume\s*plaquetario\s*medio|vpm|mpv/, "VPM (Volume Plaquetário Médio)"],
  [/mielocitos/, "Mielócitos"],
  [/metamielocitos/, "Metamielócitos"],
  [/promielocitos/, "Promielócitos"],
  [/blastos/, "Blastos"],
  [/plasmocitos/, "Plasmócitos"],

  // ── Velocidade de Hemossedimentação ──
  [/vhs|velocidade.*hemossedimentacao|vel.*sedimentacao/, "VHS"],

  // ── Coagulation ──
  [/tempo\s*de\s*protrombina|tp\b|\binr\b/, "TP / INR"],
  [/ttpa|tempo.*tromboplastina/, "TTPA"],
  [/fibrinogenio/, "Fibrinogênio"],
  [/tempo\s*de\s*sangramento/, "Tempo de Sangramento"],
  [/tempo\s*de\s*coagulacao/, "Tempo de Coagulação"],
  [/d\s*dimero|d\s*dimer/, "D-Dímero"],

  // ── Thyroid ──
  [/tsh/, "TSH"],
  [/t4\s*livre/, "T4 Livre"],
  [/t3\s*livre/, "T3 Livre"],
  [/t4\s*total/, "T4 Total"],
  [/t3\s*total/, "T3 Total"],
  [/anti\s*tpo|anticorpo\s*anti\s*peroxidase/, "Anti-TPO"],
  [/anti\s*tireoglobulina/, "Anti-Tireoglobulina"],
  [/tireoglobulina(?!\s*anti)/, "Tireoglobulina"],
  [/calcitonina/, "Calcitonina"],

  // ── Hormones ──
  [/insulina\s*(basal|jejum)?/, "Insulina"],
  [/peptideo\s*c|peptideo c/, "Peptídeo C"],
  [/homa\s*ir|homa\s*beta|indice\s*homa/, "HOMA-IR"],
  [/cortisol\s*basal|^cortisol$/, "Cortisol"],
  [/cortisol\s*salivar/, "Cortisol Salivar"],
  [/testosterona\s*total/, "Testosterona Total"],
  [/testosterona\s*livre/, "Testosterona Livre"],
  [/testosterona\s*biodisponivel/, "Testosterona Biodisponível"],
  [/shbg|globulina\s*ligadora/, "SHBG"],
  [/estradiol/, "Estradiol"],
  [/progesterona/, "Progesterona"],
  [/prolactina/, "Prolactina"],
  [/\blh\b/, "LH"],
  [/\bfsh\b/, "FSH"],
  [/dhea\s*s|dehidroepiandrosterona\s*sulfato/, "DHEA-S"],
  [/dhea(?!\s*s)/, "DHEA"],
  [/pth|paratormonio/, "PTH"],
  [/gh|hormonio\s*(do\s*)?crescimento|somatotropina/, "GH"],
  [/igf\s*1|somatomedina/, "IGF-1"],
  [/aldosterona/, "Aldosterona"],
  [/renina/, "Renina"],
  [/androstenediona/, "Androstenediona"],
  [/17\s*oh\s*progesterona|17\s*alfa\s*hidroxiprogesterona/, "17-OH Progesterona"],
  [/beta\s*hcg|bhcg|gonadotrofina\s*corionica/, "Beta-HCG"],
  [/eritropoietina|epo\b/, "Eritropoietina"],

  // ── Vitamins ──
  [/vitamina\s*d3|vitamina\s*d\b|25\s*hidroxi.*vitamina|colecalciferol|25\s*oh\s*vitamina/, "Vitamina D"],
  [/vitamina\s*b12|cobalamina|cianocobalamina/, "Vitamina B12"],
  [/vitamina\s*b6|piridoxina/, "Vitamina B6"],
  [/vitamina\s*b1|tiamina/, "Vitamina B1"],
  [/vitamina\s*b2|riboflavina/, "Vitamina B2"],
  [/vitamina\s*b9|acido\s*folico|folato/, "Ácido Fólico"],
  [/vitamina\s*a|retinol/, "Vitamina A"],
  [/vitamina\s*e|tocoferol/, "Vitamina E"],
  [/vitamina\s*c|ascorb/, "Vitamina C"],
  [/vitamina\s*k/, "Vitamina K"],
  [/homocisteina/, "Homocisteína"],

  // ── Inflammatory / Immunology ──
  [/pcr\s*ultra|pcr\s*us|proteina\s*c\s*reativa\s*ultra/, "PCR Ultrassensível"],
  [/pcr|proteina\s*c\s*reativ/, "PCR (Proteína C Reativa)"],
  [/fator\s*reumatoide/, "Fator Reumatóide"],
  [/anti\s*nuclear|fan\b|fator\s*antinuclear/, "FAN"],
  [/anti\s*ccp|anticorpo\s*anti\s*peptideo\s*citrulinado/, "Anti-CCP"],
  [/complemento\s*c3|c3\b/, "Complemento C3"],
  [/complemento\s*c4|c4\b/, "Complemento C4"],
  [/ige\s*total|imunoglobulina\s*e/, "IgE Total"],
  [/iga\b|imunoglobulina\s*a/, "IgA"],
  [/igg\b|imunoglobulina\s*g/, "IgG"],
  [/igm\b|imunoglobulina\s*m/, "IgM"],
  [/anti\s*dna|anti\s*ds\s*dna/, "Anti-DNA"],
  [/aslo|antiestreptolisina/, "ASLO"],
  [/interleucina/, "Interleucina"],
  [/mucoproteinas/, "Mucoproteínas"],
  [/alfa\s*1\s*glicoproteina|orosomucoid/, "Alfa-1 Glicoproteína Ácida"],
  [/procalcitonina/, "Procalcitonina"],

  // ── Tumor markers ──
  [/psa\s*total/, "PSA Total"],
  [/psa\s*livre/, "PSA Livre"],
  [/relacao\s*psa/, "Relação PSA Livre/Total"],
  [/^psa$/, "PSA Total"],
  [/cea\b|antigeno\s*carcinoembrionario/, "CEA"],
  [/ca\s*125/, "CA 125"],
  [/ca\s*19\s*9/, "CA 19-9"],
  [/ca\s*15\s*3/, "CA 15-3"],
  [/ca\s*72\s*4/, "CA 72-4"],
  [/alfa\s*feto\s*proteina|afp/, "Alfafetoproteína"],

  // ── Glycemic index extras ──
  [/frutosamina/, "Frutosamina"],

  // ── Urine ──
  [/microalbuminuria|albumina\s*urinaria/, "Microalbuminúria"],
  [/proteinuria|proteina\s*urinaria/, "Proteinúria"],
  [/creatinuria|creatinina\s*urinaria/, "Creatinina Urinária"],
  [/relacao\s*albumina\s*creatinina|rac\b/, "Relação Albumina/Creatinina"],
  [/calcio\s*urinario|calciuria/, "Cálcio Urinário"],
  [/acido\s*urico\s*urinario|uricosuria/, "Ácido Úrico Urinário"],
  [/sodio\s*urinario|natriurese/, "Sódio Urinário"],

  // ── Metabolic panel ──
  [/lactato|acido\s*latico/, "Lactato"],
  [/amonia/, "Amônia"],
  [/gasometria/, "Gasometria"],
  [/ph\s*(sanguineo|arterial|venoso)/, "pH Sanguíneo"],
  [/pco2/, "pCO2"],
  [/po2/, "pO2"],
  [/saturacao\s*de\s*o2|so2/, "Saturação O2"],
  [/excesso\s*de\s*base|be\b/, "Excesso de Base (BE)"],

  // ── Serology / Infectious ──
  [/anti\s*hiv|hiv/, "HIV"],
  [/hbsag|antigeno\s*superficie\s*hepatite\s*b/, "HBsAg"],
  [/anti\s*hbs/, "Anti-HBs"],
  [/anti\s*hcv|hepatite\s*c/, "Anti-HCV"],
  [/anti\s*hbc/, "Anti-HBc"],
  [/vdrl|sifilis/, "VDRL"],
  [/toxoplasmose\s*igg/, "Toxoplasmose IgG"],
  [/toxoplasmose\s*igm/, "Toxoplasmose IgM"],
  [/citomegalovirus\s*igg|cmv\s*igg/, "CMV IgG"],
  [/citomegalovirus\s*igm|cmv\s*igm/, "CMV IgM"],
  [/rubeola\s*igg/, "Rubéola IgG"],
  [/rubeola\s*igm/, "Rubéola IgM"],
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

// ─── 3. Stratified exam detection ─────────────────────────────────────────────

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
  members: string[];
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

// ─── 4. Clinical area classification ──────────────────────────────────────────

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
  | "Sorologia"
  | "Outros";

const AREA_MAP: Record<string, ClinicalArea> = {
  // Bioquímicos
  "Glicose (Jejum)": "Bioquímicos",
  "Glicose Pós-Prandial": "Bioquímicos",
  "Glicose 30 min": "Bioquímicos",
  "Glicose 60 min": "Bioquímicos",
  "Glicose 90 min": "Bioquímicos",
  "Glicose 120 min": "Bioquímicos",
  "Glicose 180 min": "Bioquímicos",
  "Glicemia Média Estimada": "Bioquímicos",
  "Hemoglobina Glicada (HbA1c)": "Bioquímicos",
  "Frutosamina": "Bioquímicos",
  "Colesterol Total": "Bioquímicos",
  "HDL Colesterol": "Bioquímicos",
  "LDL Colesterol": "Bioquímicos",
  "VLDL Colesterol": "Bioquímicos",
  "Colesterol não-HDL": "Bioquímicos",
  "Triglicerídeos": "Bioquímicos",
  "Lipoproteína (a)": "Bioquímicos",
  "Apolipoproteína A": "Bioquímicos",
  "Apolipoproteína B": "Bioquímicos",
  "Creatinina": "Bioquímicos",
  "Ureia": "Bioquímicos",
  "Ácido Úrico": "Bioquímicos",
  "TFG (Clearance)": "Bioquímicos",
  "Cistatina C": "Bioquímicos",
  "TGO (AST)": "Bioquímicos",
  "TGP (ALT)": "Bioquímicos",
  "Gama GT": "Bioquímicos",
  "Fosfatase Alcalina": "Bioquímicos",
  "Bilirrubina Total": "Bioquímicos",
  "Bilirrubina Direta": "Bioquímicos",
  "Bilirrubina Indireta": "Bioquímicos",
  "Albumina": "Bioquímicos",
  "Proteínas Totais": "Bioquímicos",
  "Globulina": "Bioquímicos",
  "Relação A/G": "Bioquímicos",
  "LDH": "Bioquímicos",
  "Amilase": "Bioquímicos",
  "Lipase": "Bioquímicos",
  "Insulina": "Bioquímicos",
  "Peptídeo C": "Bioquímicos",
  "HOMA-IR": "Bioquímicos",
  "CPK (Creatinoquinase)": "Bioquímicos",
  "CK-MB": "Bioquímicos",
  "Troponina": "Bioquímicos",
  "Mioglobina": "Bioquímicos",
  "Lactato": "Bioquímicos",
  "Amônia": "Bioquímicos",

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
  "Neutrófilos Segmentados": "Hematológicos",
  "Bastonetes": "Hematológicos",
  "Linfócitos": "Hematológicos",
  "Linfócitos Atípicos": "Hematológicos",
  "Monócitos": "Hematológicos",
  "Eosinófilos": "Hematológicos",
  "Basófilos": "Hematológicos",
  "Plaquetas": "Hematológicos",
  "Reticulócitos": "Hematológicos",
  "VPM (Volume Plaquetário Médio)": "Hematológicos",
  "Mielócitos": "Hematológicos",
  "Metamielócitos": "Hematológicos",
  "Promielócitos": "Hematológicos",
  "Blastos": "Hematológicos",
  "Plasmócitos": "Hematológicos",
  "VHS": "Hematológicos",

  // Coagulação
  "TP / INR": "Coagulação",
  "TTPA": "Coagulação",
  "Fibrinogênio": "Coagulação",
  "Tempo de Sangramento": "Coagulação",
  "Tempo de Coagulação": "Coagulação",
  "D-Dímero": "Coagulação",

  // Tireoide
  "TSH": "Tireoide",
  "T4 Livre": "Tireoide",
  "T3 Livre": "Tireoide",
  "T4 Total": "Tireoide",
  "T3 Total": "Tireoide",
  "Anti-TPO": "Tireoide",
  "Anti-Tireoglobulina": "Tireoide",
  "Tireoglobulina": "Tireoide",
  "Calcitonina": "Tireoide",

  // Hormonais
  "Cortisol": "Hormonais",
  "Cortisol Salivar": "Hormonais",
  "Testosterona Total": "Hormonais",
  "Testosterona Livre": "Hormonais",
  "Testosterona Biodisponível": "Hormonais",
  "SHBG": "Hormonais",
  "Estradiol": "Hormonais",
  "Progesterona": "Hormonais",
  "Prolactina": "Hormonais",
  "LH": "Hormonais",
  "FSH": "Hormonais",
  "DHEA-S": "Hormonais",
  "DHEA": "Hormonais",
  "PTH": "Hormonais",
  "GH": "Hormonais",
  "IGF-1": "Hormonais",
  "Aldosterona": "Hormonais",
  "Renina": "Hormonais",
  "Androstenediona": "Hormonais",
  "17-OH Progesterona": "Hormonais",
  "Beta-HCG": "Hormonais",
  "Eritropoietina": "Hormonais",

  // Vitaminas e Minerais
  "Vitamina D": "Vitaminas e Minerais",
  "Vitamina B12": "Vitaminas e Minerais",
  "Vitamina B6": "Vitaminas e Minerais",
  "Vitamina B1": "Vitaminas e Minerais",
  "Vitamina B2": "Vitaminas e Minerais",
  "Ácido Fólico": "Vitaminas e Minerais",
  "Vitamina A": "Vitaminas e Minerais",
  "Vitamina E": "Vitaminas e Minerais",
  "Vitamina C": "Vitaminas e Minerais",
  "Vitamina K": "Vitaminas e Minerais",
  "Homocisteína": "Vitaminas e Minerais",
  "Sódio": "Vitaminas e Minerais",
  "Potássio": "Vitaminas e Minerais",
  "Cloro": "Vitaminas e Minerais",
  "Cálcio Iônico": "Vitaminas e Minerais",
  "Cálcio": "Vitaminas e Minerais",
  "Magnésio": "Vitaminas e Minerais",
  "Fósforo": "Vitaminas e Minerais",
  "Ferro Sérico": "Vitaminas e Minerais",
  "Ferritina": "Vitaminas e Minerais",
  "Transferrina": "Vitaminas e Minerais",
  "Índice de Saturação de Transferrina": "Vitaminas e Minerais",
  "Zinco": "Vitaminas e Minerais",
  "Cobre": "Vitaminas e Minerais",
  "Selênio": "Vitaminas e Minerais",
  "Manganês": "Vitaminas e Minerais",
  "Lítio": "Vitaminas e Minerais",
  "Bicarbonato": "Vitaminas e Minerais",

  // Imunológicos
  "PCR (Proteína C Reativa)": "Imunológicos",
  "PCR Ultrassensível": "Imunológicos",
  "Fator Reumatóide": "Imunológicos",
  "FAN": "Imunológicos",
  "Anti-CCP": "Imunológicos",
  "Complemento C3": "Imunológicos",
  "Complemento C4": "Imunológicos",
  "IgE Total": "Imunológicos",
  "IgA": "Imunológicos",
  "IgG": "Imunológicos",
  "IgM": "Imunológicos",
  "Anti-DNA": "Imunológicos",
  "ASLO": "Imunológicos",
  "Interleucina": "Imunológicos",
  "Mucoproteínas": "Imunológicos",
  "Alfa-1 Glicoproteína Ácida": "Imunológicos",
  "Procalcitonina": "Imunológicos",

  // Marcadores Tumorais
  "PSA Total": "Marcadores Tumorais",
  "PSA Livre": "Marcadores Tumorais",
  "Relação PSA Livre/Total": "Marcadores Tumorais",
  "CEA": "Marcadores Tumorais",
  "CA 125": "Marcadores Tumorais",
  "CA 19-9": "Marcadores Tumorais",
  "CA 15-3": "Marcadores Tumorais",
  "CA 72-4": "Marcadores Tumorais",
  "Alfafetoproteína": "Marcadores Tumorais",

  // Urinários
  "Microalbuminúria": "Urinários",
  "Proteinúria": "Urinários",
  "Creatinina Urinária": "Urinários",
  "Relação Albumina/Creatinina": "Urinários",
  "Cálcio Urinário": "Urinários",
  "Ácido Úrico Urinário": "Urinários",
  "Sódio Urinário": "Urinários",

  // Sorologia
  "HIV": "Sorologia",
  "HBsAg": "Sorologia",
  "Anti-HBs": "Sorologia",
  "Anti-HCV": "Sorologia",
  "Anti-HBc": "Sorologia",
  "VDRL": "Sorologia",
  "Toxoplasmose IgG": "Sorologia",
  "Toxoplasmose IgM": "Sorologia",
  "CMV IgG": "Sorologia",
  "CMV IgM": "Sorologia",
  "Rubéola IgG": "Sorologia",
  "Rubéola IgM": "Sorologia",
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
  "Sorologia",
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
  "Sorologia": "🧬",
  "Outros": "📋",
};

export function getAreaIcon(area: ClinicalArea): string {
  return AREA_ICONS[area] || "📋";
}
