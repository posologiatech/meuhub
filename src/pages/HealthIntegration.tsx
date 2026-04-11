import { useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import {
  Loader2, Search, ExternalLink, AlertTriangle, Pill, Globe, Shield,
  Building2, FileText, BookOpen, Activity, ChevronDown, ChevronRight, Sparkles
} from "lucide-react";

/* ─── AI helper ─── */
async function callAI(prompt: string, type: string): Promise<string> {
  try {
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session) return "";
    const res = await supabase.functions.invoke("ai-assistant", {
      body: { prompt, type },
    });
    if (res.error) throw res.error;
    return res.data?.result || "";
  } catch {
    return "";
  }
}

/* ─── PT→EN dictionary (expanded) ─── */
const PT_EN_DICT: Record<string, string> = {
  "ibuprofeno": "ibuprofen", "paracetamol": "acetaminophen", "metformina": "metformin",
  "aspirina": "aspirin", "amoxicilina": "amoxicillin", "dipirona": "dipyrone",
  "losartana": "losartan", "enalapril": "enalapril", "amlodipino": "amlodipine",
  "sinvastatina": "simvastatin", "atorvastatina": "atorvastatin", "rosuvastatina": "rosuvastatin",
  "omeprazol": "omeprazole", "pantoprazol": "pantoprazole", "fluoxetina": "fluoxetine",
  "sertralina": "sertraline", "diclofenaco": "diclofenac", "nimesulida": "nimesulide",
  "azitromicina": "azithromycin", "ciprofloxacino": "ciprofloxacin", "cefalexina": "cephalexin",
  "clonazepam": "clonazepam", "diazepam": "diazepam", "lorazepam": "lorazepam",
  "prednisona": "prednisone", "dexametasona": "dexamethasone", "levotiroxina": "levothyroxine",
  "warfarina": "warfarin", "insulina": "insulin", "glibenclamida": "glyburide",
  "captopril": "captopril", "hidroclorotiazida": "hydrochlorothiazide", "furosemida": "furosemide",
  "espironolactona": "spironolactone", "tramadol": "tramadol", "codeina": "codeine",
  "morfina": "morphine", "gabapentina": "gabapentin", "carbamazepina": "carbamazepine",
  "valproato": "valproate", "risperidona": "risperidone", "quetiapina": "quetiapine",
  "haloperidol": "haloperidol", "metoclopramida": "metoclopramide", "ondansetrona": "ondansetron",
  "ranitidina": "ranitidine", "domperidona": "domperidone", "bromoprida": "bromopride",
  "ezetimiba": "ezetimibe", "semaglutida": "semaglutide", "liraglutida": "liraglutide",
  "dapagliflozina": "dapagliflozin", "empagliflozina": "empagliflozin", "sitagliptina": "sitagliptin",
  "rivaroxabana": "rivaroxaban", "apixabana": "apixaban", "clopidogrel": "clopidogrel",
  "pregabalina": "pregabalin", "duloxetina": "duloxetine", "venlafaxina": "venlafaxine",
  "escitalopram": "escitalopram", "bupropiona": "bupropion", "lítio": "lithium",
  "metotrexato": "methotrexate", "azatioprina": "azathioprine", "ciclosporina": "cyclosporine",
  "tacrolimo": "tacrolimus", "rituximabe": "rituximab", "adalimumabe": "adalimumab",
  "infliximabe": "infliximab", "trastuzumabe": "trastuzumab", "bevacizumabe": "bevacizumab",
  "aciclovir": "acyclovir", "oseltamivir": "oseltamivir", "fluconazol": "fluconazole",
  "cetoconazol": "ketoconazole", "albendazol": "albendazole", "ivermectina": "ivermectin",
  "metronidazol": "metronidazole", "salbutamol": "albuterol", "formoterol": "formoterol",
  "montelucaste": "montelukast", "desloratadina": "desloratadine", "fexofenadina": "fexofenadine",
};

async function translateQuery(q: string): Promise<string> {
  const lower = q.trim().toLowerCase();
  // Check dictionary first
  if (PT_EN_DICT[lower]) return PT_EN_DICT[lower];
  // Use AI translation for unknown terms
  const translated = await callAI(q, "translate_query");
  return translated.trim() || q;
}

/* ─── Translate text via AI ─── */
async function translateToPortuguese(text: string): Promise<string> {
  const result = await callAI(text, "translate");
  return result || text;
}

/* ─── OpenFDA ─── */
function OpenFDAIntegration() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [translating, setTranslating] = useState<Record<number, boolean>>({});
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError("");
    setTranslations({});
    const englishQuery = await translateQuery(query);
    try {
      // Try multiple search strategies
      let items: any[] = [];
      
      // Strategy 1: Search brand_name and generic_name without quotes (broader match)
      const res1 = await fetch(
        `https://api.fda.gov/drug/label.json?search=openfda.brand_name:${encodeURIComponent(englishQuery)}+openfda.generic_name:${encodeURIComponent(englishQuery)}&limit=10`
      );
      if (res1.ok) {
        const data1 = await res1.json();
        items = data1.results || [];
      }
      
      // Strategy 2: If no results, try substance_name
      if (items.length === 0) {
        const res2 = await fetch(
          `https://api.fda.gov/drug/label.json?search=openfda.substance_name:${encodeURIComponent(englishQuery)}&limit=10`
        );
        if (res2.ok) {
          const data2 = await res2.json();
          items = data2.results || [];
        }
      }

      // Strategy 3: If still no results, try general search
      if (items.length === 0) {
        const res3 = await fetch(
          `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(englishQuery)}&limit=10`
        );
        if (res3.ok) {
          const data3 = await res3.json();
          items = data3.results || [];
        }
      }

      setResults(items);

      // Auto-translate first 3 results
      items.slice(0, 3).forEach(async (r: any, i: number) => {
        const fields: string[] = [];
        if (r.indications_and_usage?.[0]) fields.push(`INDICAÇÕES: ${r.indications_and_usage[0].substring(0, 500)}`);
        if (r.warnings?.[0]) fields.push(`ADVERTÊNCIAS: ${r.warnings[0].substring(0, 400)}`);
        if (fields.length === 0) return;
        setTranslating(prev => ({ ...prev, [i]: true }));
        const translated = await translateToPortuguese(fields.join("\n\n"));
        const parts = translated.split(/ADVERTÊNCIAS:|INDICAÇÕES:/i).filter(Boolean);
        if (r.indications_and_usage?.[0]) {
          setTranslations(prev => ({ ...prev, [`ind_${i}`]: parts[0]?.trim() || r.indications_and_usage[0] }));
        }
        if (r.warnings?.[0] && parts.length > 1) {
          setTranslations(prev => ({ ...prev, [`warn_${i}`]: parts[1]?.trim() || r.warnings[0] }));
        }
        setTranslating(prev => ({ ...prev, [i]: false }));
      });
    } catch {
      setError("Erro ao buscar. Verifique o termo e tente novamente.");
      setResults([]);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Pill className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">OpenFDA API</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Pesquise em português — termos traduzidos automaticamente por IA.</p>
      </div>
      <div className="flex gap-2">
        <Input
          placeholder="Pesquise em português (ex: ezetimiba, semaglutida, metformina)..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === "Enter" && search()}
        />
        <Button onClick={search} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {results.length === 0 && !loading && !error && query && (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhum resultado encontrado.</p>
      )}
      {results.map((r, i) => (
        <Card key={i}>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">{r.openfda?.brand_name?.[0] || "Medicamento"}</h3>
              <Badge variant="outline">{r.openfda?.product_type?.[0] || "Drug"}</Badge>
            </div>
            {r.openfda?.generic_name?.[0] && (
              <p className="text-xs text-muted-foreground">Genérico: {r.openfda.generic_name[0]}</p>
            )}
            {r.openfda?.manufacturer_name?.[0] && (
              <p className="text-xs text-muted-foreground">Fabricante: {r.openfda.manufacturer_name[0]}</p>
            )}
            {r.openfda?.route?.[0] && (
              <p className="text-xs text-muted-foreground">Via: {r.openfda.route[0]}</p>
            )}
            {r.indications_and_usage?.[0] && (
              <div className="mt-2 p-2 rounded bg-primary/5 border border-primary/10">
                <p className="text-xs font-medium text-primary mb-1">Indicações</p>
                {translating[i] ? (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Traduzindo...</div>
                ) : (
                  <p className="text-xs">{(translations[`ind_${i}`] || r.indications_and_usage[0]).substring(0, 400)}</p>
                )}
              </div>
            )}
            {r.warnings?.[0] && (
              <div className="mt-2 p-2 rounded bg-destructive/5 border border-destructive/10">
                <p className="text-xs font-medium text-destructive mb-1 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> Advertências
                </p>
                {translating[i] ? (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Traduzindo...</div>
                ) : (
                  <p className="text-xs">{(translations[`warn_${i}`] || r.warnings[0]).substring(0, 300)}</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ─── PubMed ─── */
function PubMedIntegration() {
  const [query, setQuery] = useState("");
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      // Translate query to English for better PubMed results
      const englishQuery = await translateQuery(query);
      
      const searchRes = await fetch(
        `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=10&sort=relevance&term=${encodeURIComponent(englishQuery)}`
      );
      const searchData = await searchRes.json();
      const ids = searchData.esearchresult?.idlist || [];
      if (ids.length === 0) { setArticles([]); setLoading(false); return; }
      const summaryRes = await fetch(
        `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`
      );
      const summaryData = await summaryRes.json();
      setArticles(ids.map((id: string) => summaryData.result?.[id]).filter(Boolean));
    } catch { setArticles([]); }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <BookOpen className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">PubMed / NCBI</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Busque artigos científicos — pesquisa traduzida automaticamente por IA.</p>
      </div>
      <div className="flex gap-2">
        <Input placeholder="Pesquisar em português (ex: semaglutida e sarcopenia)..." value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && search()} />
        <Button onClick={search} disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}</Button>
      </div>
      {articles.length === 0 && !loading && query && <p className="text-sm text-muted-foreground text-center py-8">Nenhum artigo encontrado.</p>}
      {articles.map((a, i) => (
        <Card key={i}>
          <CardContent className="p-4 space-y-2">
            <a href={`https://pubmed.ncbi.nlm.nih.gov/${a.uid}/`} target="_blank" rel="noopener noreferrer" className="font-semibold text-sm text-foreground hover:text-primary transition-colors">{a.title}</a>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-[10px]">{a.source}</Badge>
              {a.pubdate && <span className="text-xs text-muted-foreground">{a.pubdate}</span>}
              <span className="text-xs text-muted-foreground">PMID: {a.uid}</span>
            </div>
            {a.authors && <p className="text-xs text-muted-foreground">{a.authors.slice(0, 3).map((au: any) => au.name).join(", ")}{a.authors.length > 3 && ` et al.`}</p>}
            <a href={`https://pubmed.ncbi.nlm.nih.gov/${a.uid}/`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">Ver no PubMed <ExternalLink className="h-3 w-3" /></a>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ─── HL7 FHIR ─── */
function FHIRIntegration() {
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [resourceType, setResourceType] = useState("Patient");

  const search = async () => {
    setLoading(true);
    try {
      const params = query.trim() ? `name=${encodeURIComponent(query)}&` : "";
      const res = await fetch(`https://hapi.fhir.org/baseR4/${resourceType}?${params}_count=10&_format=json`);
      const data = await res.json();
      setPatients(data.entry?.map((e: any) => e.resource) || []);
    } catch { setPatients([]); }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Globe className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">HL7 FHIR</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Interoperabilidade via padrão FHIR R4 (servidor de teste).</p>
      </div>
      <div className="flex gap-2">
        <select className="px-3 py-2 rounded-md border border-input bg-background text-sm" value={resourceType} onChange={e => setResourceType(e.target.value)}>
          <option value="Patient">Patient</option>
          <option value="Observation">Observation</option>
          <option value="Condition">Condition</option>
          <option value="MedicationRequest">MedicationRequest</option>
        </select>
        <Input placeholder="Pesquisar..." value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && search()} />
        <Button onClick={search} disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}</Button>
      </div>
      {patients.length === 0 && !loading && <p className="text-sm text-muted-foreground text-center py-8">Clique em buscar para carregar recursos FHIR.</p>}
      {patients.map((p, i) => (
        <Card key={i}>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">
                {resourceType === "Patient" ? (p.name?.[0]?.given?.join(" ") || "") + " " + (p.name?.[0]?.family || "") : p.code?.text || p.code?.coding?.[0]?.display || p.resourceType}
              </h3>
              <Badge variant="outline" className="text-[10px]">{p.resourceType}</Badge>
            </div>
            {p.birthDate && <p className="text-xs text-muted-foreground">Nascimento: {p.birthDate}</p>}
            {p.gender && <p className="text-xs text-muted-foreground">Gênero: {p.gender}</p>}
            {p.valueQuantity && <p className="text-xs">Valor: {p.valueQuantity.value} {p.valueQuantity.unit}</p>}
            <details className="mt-2">
              <summary className="text-xs text-primary cursor-pointer">Ver JSON</summary>
              <pre className="mt-2 p-2 rounded bg-muted text-[10px] overflow-x-auto max-h-40">{JSON.stringify(p, null, 2)}</pre>
            </details>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ─── ICD-11 with AI Search ─── */
const ICD11_CATEGORIES = [
  { code: "1", title: "Doenças infecciosas ou parasitárias", examples: "COVID-19, Tuberculose, HIV" },
  { code: "2", title: "Neoplasias", examples: "Câncer de mama, Leucemia, Melanoma" },
  { code: "3", title: "Doenças do sangue", examples: "Anemia, Hemofilia, Trombocitopenia" },
  { code: "4", title: "Doenças do sistema imunológico", examples: "Lúpus, Artrite reumatoide, Imunodeficiência" },
  { code: "5", title: "Doenças endócrinas, nutricionais ou metabólicas", examples: "Diabetes, Hipotireoidismo, Obesidade" },
  { code: "6", title: "Transtornos mentais e comportamentais", examples: "Depressão, Ansiedade, Esquizofrenia" },
  { code: "7", title: "Doenças do sono-vigília", examples: "Insônia, Apneia do sono, Narcolepsia" },
  { code: "8", title: "Doenças do sistema nervoso", examples: "Alzheimer, Parkinson, Epilepsia" },
  { code: "9", title: "Doenças do olho", examples: "Glaucoma, Catarata, Degeneração macular" },
  { code: "11", title: "Doenças do sistema circulatório", examples: "Hipertensão, Infarto, AVC" },
  { code: "12", title: "Doenças do sistema respiratório", examples: "Asma, DPOC, Pneumonia" },
  { code: "13", title: "Doenças do sistema digestivo", examples: "Gastrite, Cirrose, Doença de Crohn" },
  { code: "14", title: "Doenças da pele", examples: "Psoríase, Dermatite, Vitiligo" },
  { code: "15", title: "Doenças do sistema musculoesquelético", examples: "Osteoporose, Artrose, Lombalgia" },
  { code: "16", title: "Doenças do sistema genitourinário", examples: "Insuficiência renal, Cistite, Endometriose" },
];

function ICD11Integration() {
  const [filter, setFilter] = useState("");
  const [aiResults, setAiResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const filtered = ICD11_CATEGORIES.filter(c =>
    c.title.toLowerCase().includes(filter.toLowerCase()) ||
    c.examples.toLowerCase().includes(filter.toLowerCase())
  );

  const searchWithAI = async () => {
    if (!filter.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const result = await callAI(filter, "search_icd");
      try {
        const parsed = JSON.parse(result);
        setAiResults(Array.isArray(parsed) ? parsed : []);
      } catch {
        // Try to extract JSON from the response
        const match = result.match(/\[[\s\S]*\]/);
        if (match) {
          setAiResults(JSON.parse(match[0]));
        } else {
          setAiResults([]);
        }
      }
    } catch {
      setAiResults([]);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <FileText className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">ICD-11 (OMS)</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Classificação Internacional de Doenças — busca por IA para encontrar códigos CID.</p>
      </div>
      <div className="flex gap-2">
        <Input
          placeholder="Digite o nome da doença (ex: diabetes, hipertensão, lombalgia)..."
          value={filter}
          onChange={e => { setFilter(e.target.value); setSearched(false); setAiResults([]); }}
          onKeyDown={e => e.key === "Enter" && searchWithAI()}
        />
        <Button onClick={searchWithAI} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Sparkles className="h-4 w-4 mr-1" /> Buscar CID</>}
        </Button>
      </div>

      {/* AI Results */}
      {aiResults.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Códigos CID encontrados pela IA</h3>
          </div>
          {aiResults.map((r, i) => (
            <Card key={i} className="border-primary/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-semibold text-sm">{r.description}</h3>
                  <Badge className="bg-primary/10 text-primary border-primary/20 font-mono">{r.code}</Badge>
                </div>
                {r.chapter && <p className="text-xs text-muted-foreground mb-1">{r.chapter}</p>}
                {r.details && <p className="text-xs text-muted-foreground">{r.details}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {searched && aiResults.length === 0 && !loading && (
        <p className="text-sm text-muted-foreground text-center py-4">Nenhum código CID encontrado para "{filter}".</p>
      )}

      {/* Categories */}
      <div className="border-t border-border pt-4">
        <h3 className="text-sm font-semibold text-muted-foreground mb-3">Categorias CID-11</h3>
        <div className="grid gap-3">
          {filtered.map(c => (
            <Card key={c.code}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-semibold text-sm">{c.title}</h3>
                  <Badge variant="outline">Cap. {c.code}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">Exemplos: {c.examples}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── ANVISA — Expandable drug cards with AI search ─── */
const ANVISA_DATA = [
  { name: "Anti-hipertensivos", reg: "C1", meds: ["Losartana", "Enalapril", "Amlodipino", "Captopril", "Hidroclorotiazida"],
    indicacoes: "Tratamento da hipertensão arterial sistêmica, insuficiência cardíaca e proteção renal em pacientes diabéticos.",
    contraindicacoes: "Gestação (IECA/BRA), estenose bilateral de artéria renal, hiperpotassemia grave.",
    posologia: "Losartana 50-100mg/dia; Enalapril 5-40mg/dia; Amlodipino 5-10mg/dia.",
    efeitos: "Tosse seca (IECA), edema de tornozelo (BCC), hipotensão, tontura." },
  { name: "Antidiabéticos", reg: "C1", meds: ["Metformina", "Glibenclamida", "Insulina NPH", "Sitagliptina", "Dapagliflozina"],
    indicacoes: "Controle glicêmico no diabetes mellitus tipo 2. Insulina para tipo 1 e tipo 2 avançado.",
    contraindicacoes: "Metformina: insuficiência renal grave (TFG <30), acidose lática. Sulfonilureias: insuficiência hepática grave.",
    posologia: "Metformina 500-2550mg/dia; Glibenclamida 2,5-20mg/dia; Insulina conforme glicemia.",
    efeitos: "Metformina: diarreia, náusea. Sulfonilureias: hipoglicemia, ganho de peso." },
  { name: "Antibióticos", reg: "C1 (receita)", meds: ["Amoxicilina", "Azitromicina", "Ciprofloxacino", "Cefalexina", "Sulfametoxazol+Trimetoprima"],
    indicacoes: "Infecções bacterianas do trato respiratório, urinário, pele e tecidos moles.",
    contraindicacoes: "Alergia à classe. Quinolonas: menores de 18 anos, gestantes. Sulfonamidas: alergia a sulfa.",
    posologia: "Amoxicilina 500mg 8/8h; Azitromicina 500mg/dia por 3 dias; Ciprofloxacino 500mg 12/12h.",
    efeitos: "Diarreia, náusea, reações alérgicas, candidíase, fotossensibilidade (quinolonas)." },
  { name: "Anti-inflamatórios (AINEs)", reg: "MIP / C1", meds: ["Ibuprofeno", "Diclofenaco", "Nimesulida", "Naproxeno", "Meloxicam"],
    indicacoes: "Dor aguda e crônica, inflamação, febre, artrite, dores musculoesqueléticas.",
    contraindicacoes: "Úlcera péptica ativa, insuficiência renal grave, último trimestre de gestação, alergia a AINEs.",
    posologia: "Ibuprofeno 400-600mg 6-8h; Diclofenaco 50mg 8/8h; Nimesulida 100mg 12/12h.",
    efeitos: "Dor gástrica, úlcera, insuficiência renal, retenção hídrica, risco cardiovascular." },
  { name: "Antidepressivos (ISRS)", reg: "C1", meds: ["Fluoxetina", "Sertralina", "Escitalopram", "Paroxetina", "Citalopram"],
    indicacoes: "Depressão maior, transtorno de ansiedade generalizada, TOC, transtorno de pânico, fobia social.",
    contraindicacoes: "Uso concomitante com IMAO. Paroxetina: gestação (categoria D).",
    posologia: "Fluoxetina 20-80mg/dia; Sertralina 50-200mg/dia; Escitalopram 10-20mg/dia.",
    efeitos: "Náusea, cefaleia, insônia, disfunção sexual, síndrome de descontinuação." },
  { name: "Anticoagulantes", reg: "C1", meds: ["Warfarina", "Rivaroxabana", "Apixabana", "Enoxaparina", "Heparina"],
    indicacoes: "Prevenção e tratamento de trombose venosa profunda, embolia pulmonar, fibrilação atrial.",
    contraindicacoes: "Hemorragia ativa, úlcera péptica ativa, cirurgia recente no SNC, coagulopatia grave.",
    posologia: "Warfarina conforme INR (2-3); Rivaroxabana 15-20mg/dia; Enoxaparina 40-80mg/dia SC.",
    efeitos: "Hemorragia, hematomas, anemia, trombocitopenia (heparina)." },
  { name: "Estatinas (hipolipemiantes)", reg: "C1", meds: ["Sinvastatina", "Atorvastatina", "Rosuvastatina", "Pravastatina"],
    indicacoes: "Redução de colesterol LDL, prevenção primária e secundária de eventos cardiovasculares.",
    contraindicacoes: "Doença hepática ativa, gestação e lactação, uso concomitante com certos inibidores CYP3A4.",
    posologia: "Sinvastatina 20-40mg/noite; Atorvastatina 10-80mg/dia; Rosuvastatina 5-40mg/dia.",
    efeitos: "Mialgia, rabdomiólise (raro), elevação de transaminases, cefaleia." },
  { name: "Analgésicos", reg: "MIP / C1 / A2", meds: ["Paracetamol", "Dipirona", "Tramadol", "Codeína", "Morfina"],
    indicacoes: "Dor leve a intensa. Opioides para dor moderada a intensa refratária.",
    contraindicacoes: "Paracetamol: hepatopatia grave. Opioides: depressão respiratória, íleo paralítico.",
    posologia: "Paracetamol 500-1000mg 6/6h (máx 4g/dia); Dipirona 500-1000mg 6/6h; Tramadol 50-100mg 6/6h.",
    efeitos: "Paracetamol: hepatotoxicidade (superdose). Opioides: sonolência, constipação, dependência." },
  { name: "Hormônios tireoidianos", reg: "C1", meds: ["Levotiroxina", "Liotironina"],
    indicacoes: "Hipotireoidismo, supressão de TSH em câncer de tireoide, mixedema.",
    contraindicacoes: "Tireotoxicose não tratada, infarto agudo do miocárdio, insuficiência adrenal não tratada.",
    posologia: "Levotiroxina 25-200mcg/dia em jejum, 30min antes do café da manhã.",
    efeitos: "Superdose: taquicardia, tremor, insônia, perda de peso, osteoporose." },
  { name: "Benzodiazepínicos", reg: "B1 (receita azul)", meds: ["Clonazepam", "Diazepam", "Lorazepam", "Alprazolam", "Bromazepam"],
    indicacoes: "Ansiedade aguda, insônia, convulsões, espasmos musculares, síndrome de abstinência alcoólica.",
    contraindicacoes: "Miastenia gravis, insuficiência respiratória grave, apneia do sono, glaucoma de ângulo fechado.",
    posologia: "Clonazepam 0,5-2mg/dia; Diazepam 5-10mg 2-3x/dia; Lorazepam 1-4mg/dia.",
    efeitos: "Sonolência, dependência, tolerância, amnésia, ataxia, depressão respiratória." },
  { name: "Corticosteroides", reg: "C1", meds: ["Prednisona", "Prednisolona", "Dexametasona", "Hidrocortisona", "Betametasona"],
    indicacoes: "Doenças inflamatórias e autoimunes, asma grave, alergias graves, insuficiência adrenal.",
    contraindicacoes: "Infecções fúngicas sistêmicas, vacinação com vacinas vivas (doses imunossupressoras).",
    posologia: "Prednisona 5-60mg/dia; Dexametasona 0,5-9mg/dia; Hidrocortisona 20-240mg/dia.",
    efeitos: "Cushing iatrogênico, hiperglicemia, osteoporose, imunossupressão, gastrite." },
  { name: "Anticonvulsivantes", reg: "C1", meds: ["Carbamazepina", "Valproato", "Fenitoína", "Lamotrigina", "Topiramato"],
    indicacoes: "Epilepsia, neuralgia do trigêmeo, transtorno bipolar (estabilizadores).",
    contraindicacoes: "Valproato: gestação (teratogênico), hepatopatia grave. Carbamazepina: BAV, porfiria.",
    posologia: "Carbamazepina 200-1200mg/dia; Valproato 500-2000mg/dia; Fenitoína 200-400mg/dia.",
    efeitos: "Sonolência, tontura, ataxia, hepatotoxicidade (valproato), Stevens-Johnson (raro)." },
  { name: "Antipsicóticos", reg: "C1", meds: ["Risperidona", "Quetiapina", "Haloperidol", "Olanzapina", "Aripiprazol"],
    indicacoes: "Esquizofrenia, transtorno bipolar, agitação psicomotora, psicoses.",
    contraindicacoes: "Depressão grave do SNC, feocromocitoma (haloperidol), QT longo.",
    posologia: "Risperidona 2-6mg/dia; Quetiapina 150-800mg/dia; Haloperidol 1-15mg/dia.",
    efeitos: "Ganho de peso, síndrome metabólica, acatisia, discinesia tardia, sedação." },
  { name: "Antieméticos", reg: "MIP / C1", meds: ["Ondansetrona", "Metoclopramida", "Domperidona", "Bromoprida", "Dimenidrinato"],
    indicacoes: "Náusea e vômito por quimioterapia, pós-operatório, gastroenterite, cinetose.",
    contraindicacoes: "Metoclopramida: Parkinson, obstrução GI, feocromocitoma. Domperidona: QT longo.",
    posologia: "Ondansetrona 4-8mg 8/8h; Metoclopramida 10mg 8/8h; Domperidona 10mg 8/8h.",
    efeitos: "Cefaleia, constipação, reações extrapiramidais (metoclopramida), arritmias (domperidona)." },
  { name: "Inibidores de bomba de prótons", reg: "MIP / C1", meds: ["Omeprazol", "Pantoprazol", "Esomeprazol", "Lansoprazol", "Rabeprazol"],
    indicacoes: "DRGE, úlcera gástrica/duodenal, erradicação de H. pylori, Zollinger-Ellison.",
    contraindicacoes: "Hipersensibilidade aos benzimidazóis. Uso prolongado: avaliar risco-benefício.",
    posologia: "Omeprazol 20-40mg/dia em jejum; Pantoprazol 20-40mg/dia; Esomeprazol 20-40mg/dia.",
    efeitos: "Cefaleia, diarreia, hipomagnesemia crônica, fraturas (uso prolongado), deficiência de B12." },
  { name: "Broncodilatadores", reg: "C1", meds: ["Salbutamol", "Formoterol", "Brometo de ipratrópio", "Tiotrópio", "Fenoterol"],
    indicacoes: "Asma, DPOC, broncoespasmo agudo, profilaxia de broncoespasmo induzido por exercício.",
    contraindicacoes: "Taquiarritmias graves (beta-agonistas), glaucoma de ângulo fechado (anticolinérgicos).",
    posologia: "Salbutamol inalatório 100-200mcg conforme necessidade; Formoterol 12mcg 12/12h.",
    efeitos: "Tremor, taquicardia, cefaleia, boca seca (anticolinérgicos), hipocalemia." },
  { name: "Imunobiológicos", reg: "C1 (biológico)", meds: ["Adalimumabe", "Infliximabe", "Rituximabe", "Trastuzumabe", "Bevacizumabe"],
    indicacoes: "Artrite reumatoide, psoríase, doença de Crohn, linfoma, câncer de mama HER2+.",
    contraindicacoes: "Infecções ativas graves, tuberculose latente não tratada, ICC grave (anti-TNF).",
    posologia: "Varia por medicamento e indicação. Administração IV ou SC em centros especializados.",
    efeitos: "Reações infusionais, imunossupressão, infecções oportunistas, hepatotoxicidade." },
  { name: "Antifúngicos", reg: "C1", meds: ["Fluconazol", "Itraconazol", "Nistatina", "Cetoconazol", "Anfotericina B"],
    indicacoes: "Candidíase oral/vaginal/sistêmica, dermatofitoses, aspergilose, criptococose.",
    contraindicacoes: "Gestação (azóis — categoria D/X), insuficiência hepática grave, QT longo (azóis).",
    posologia: "Fluconazol 150mg dose única (vaginal) ou 200-400mg/dia (sistêmico); Nistatina 500.000UI 6/6h.",
    efeitos: "Hepatotoxicidade, náusea, cefaleia, interações medicamentosas importantes (azóis)." },
  { name: "Antivirais", reg: "C1", meds: ["Aciclovir", "Oseltamivir", "Tenofovir", "Sofosbuvir", "Ritonavir"],
    indicacoes: "Herpes simples/zóster, influenza, HIV/AIDS, hepatite C crônica.",
    contraindicacoes: "Insuficiência renal grave (ajuste de dose). Interações complexas na terapia antirretroviral.",
    posologia: "Aciclovir 400mg 8/8h (herpes); Oseltamivir 75mg 12/12h por 5 dias (influenza).",
    efeitos: "Náusea, cefaleia, nefrotoxicidade (aciclovir IV), síndrome metabólica (antirretrovirais)." },
  { name: "Antiparasitários", reg: "MIP / C1", meds: ["Albendazol", "Ivermectina", "Metronidazol", "Praziquantel", "Mebendazol"],
    indicacoes: "Helmintíases, amebíase, giardíase, esquistossomose, escabiose, oncocercose.",
    contraindicacoes: "Gestação (1º trimestre — albendazol). Metronidazol: uso com álcool (efeito dissulfiram).",
    posologia: "Albendazol 400mg dose única; Ivermectina 200mcg/kg dose única; Metronidazol 250mg 8/8h.",
    efeitos: "Náusea, cefaleia, tontura, dor abdominal, gosto metálico (metronidazol)." },
];

function ANVISAIntegration() {
  const [filter, setFilter] = useState("");
  const [openItems, setOpenItems] = useState<Record<number, boolean>>({});
  const [aiResults, setAiResults] = useState<any[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSearched, setAiSearched] = useState(false);

  const filtered = ANVISA_DATA.filter(c =>
    c.name.toLowerCase().includes(filter.toLowerCase()) ||
    c.meds.some(m => m.toLowerCase().includes(filter.toLowerCase()))
  );

  const toggle = (idx: number) => setOpenItems(prev => ({ ...prev, [idx]: !prev[idx] }));

  const searchWithAI = async () => {
    if (!filter.trim()) return;
    setAiLoading(true);
    setAiSearched(true);
    try {
      const result = await callAI(filter, "search_drug");
      try {
        const parsed = JSON.parse(result);
        setAiResults(Array.isArray(parsed) ? parsed : []);
      } catch {
        const match = result.match(/\[[\s\S]*\]/);
        if (match) setAiResults(JSON.parse(match[0]));
        else setAiResults([]);
      }
    } catch {
      setAiResults([]);
    }
    setAiLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">ANVISA — Bulas e Referências</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Consulte bulas por classe terapêutica ou busque qualquer medicamento com IA.</p>
      </div>
      <div className="flex gap-2">
        <Input
          placeholder="Buscar por classe ou medicamento (ex: ezetimiba, antibióticos)..."
          value={filter}
          onChange={e => { setFilter(e.target.value); setAiSearched(false); setAiResults([]); }}
          onKeyDown={e => e.key === "Enter" && searchWithAI()}
        />
        <Button onClick={searchWithAI} disabled={aiLoading} variant="outline">
          {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Sparkles className="h-4 w-4 mr-1" /> Buscar com IA</>}
        </Button>
      </div>

      {/* AI Results */}
      {aiResults.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Resultados da IA</h3>
          </div>
          {aiResults.map((r, i) => (
            <Card key={i} className="border-primary/20">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">{r.name}</h3>
                  <Badge variant="outline" className="text-[10px]">{r.reg || r.class}</Badge>
                </div>
                {r.generic_name && <p className="text-xs text-muted-foreground">Princípio ativo: {r.generic_name}</p>}
                {r.indications && (
                  <div className="p-2 rounded bg-primary/5 border border-primary/10">
                    <p className="text-xs font-semibold text-primary mb-1">💊 Indicações</p>
                    <p className="text-xs">{r.indications}</p>
                  </div>
                )}
                {r.contraindications && (
                  <div className="p-2 rounded bg-destructive/5 border border-destructive/10">
                    <p className="text-xs font-semibold text-destructive mb-1">⚠️ Contraindicações</p>
                    <p className="text-xs">{r.contraindications}</p>
                  </div>
                )}
                {r.dosage && (
                  <div className="p-2 rounded bg-muted border border-border">
                    <p className="text-xs font-semibold text-foreground mb-1">📋 Posologia</p>
                    <p className="text-xs">{r.dosage}</p>
                  </div>
                )}
                {r.side_effects && (
                  <div className="p-2 rounded bg-amber-500/5 border border-amber-500/10">
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">🔍 Efeitos colaterais</p>
                    <p className="text-xs">{r.side_effects}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {aiSearched && aiResults.length === 0 && !aiLoading && (
        <p className="text-sm text-muted-foreground text-center py-4">Nenhum resultado da IA para "{filter}".</p>
      )}

      {/* Static data */}
      <div className={aiResults.length > 0 ? "border-t border-border pt-4" : ""}>
        {aiResults.length > 0 && <h3 className="text-sm font-semibold text-muted-foreground mb-3">Base local</h3>}
        <div className="grid gap-3">
          {filtered.map((c, i) => (
            <Collapsible key={i} open={openItems[i]} onOpenChange={() => toggle(i)}>
              <Card className="overflow-hidden">
                <CollapsibleTrigger asChild>
                  <CardContent className="p-4 cursor-pointer hover:bg-muted/30 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {openItems[i] ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                        <h3 className="font-semibold text-sm">{c.name}</h3>
                      </div>
                      <Badge variant="outline" className="text-[10px]">Cat. {c.reg}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2 ml-6">
                      {c.meds.map((m, mi) => (
                        <Badge key={mi} variant="secondary" className="text-[10px]">{m}</Badge>
                      ))}
                    </div>
                  </CardContent>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
                    <div className="p-2 rounded bg-primary/5 border border-primary/10">
                      <p className="text-xs font-semibold text-primary mb-1">💊 Indicações</p>
                      <p className="text-xs">{c.indicacoes}</p>
                    </div>
                    <div className="p-2 rounded bg-destructive/5 border border-destructive/10">
                      <p className="text-xs font-semibold text-destructive mb-1">⚠️ Contraindicações</p>
                      <p className="text-xs">{c.contraindicacoes}</p>
                    </div>
                    <div className="p-2 rounded bg-muted border border-border">
                      <p className="text-xs font-semibold text-foreground mb-1">📋 Posologia padrão</p>
                      <p className="text-xs">{c.posologia}</p>
                    </div>
                    <div className="p-2 rounded bg-amber-500/5 border border-amber-500/10">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">🔍 Efeitos colaterais</p>
                      <p className="text-xs">{c.efeitos}</p>
                    </div>
                  </div>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          ))}
          {filtered.length === 0 && !aiSearched && <p className="text-sm text-muted-foreground text-center py-8">Nenhuma classe terapêutica encontrada. Use "Buscar com IA" para pesquisar qualquer medicamento.</p>}
        </div>
      </div>
    </div>
  );
}

/* ─── TISS/ANS — with AI search ─── */
const TISS_DATA = [
  { code: "10101012", desc: "Consulta em consultório (no horário normal)", type: "Consulta", porte: "1C", detail: "Consulta médica ambulatorial em horário comercial, presencial, com duração média de 15-30 minutos." },
  { code: "10101039", desc: "Consulta em domicílio", type: "Consulta", porte: "2C", detail: "Visita médica domiciliar para pacientes impossibilitados de deslocamento." },
  { code: "10101020", desc: "Consulta em pronto-socorro", type: "Consulta", porte: "1C", detail: "Atendimento médico de urgência/emergência em unidade de pronto-socorro." },
  { code: "10102019", desc: "Consulta de acompanhamento em UTI", type: "Consulta", porte: "3C", detail: "Acompanhamento diário de paciente internado em UTI." },
  { code: "20101015", desc: "Hemograma completo", type: "Exame laboratorial", porte: "1A", detail: "Contagem de hemácias, leucócitos, plaquetas, hemoglobina, hematócrito e índices hematimétricos." },
  { code: "20101058", desc: "Glicose sérica", type: "Exame laboratorial", porte: "1A", detail: "Dosagem de glicose no sangue para rastreamento e controle de diabetes." },
  { code: "20101040", desc: "Colesterol total", type: "Exame laboratorial", porte: "1A", detail: "Dosagem de colesterol total para avaliação de risco cardiovascular." },
  { code: "20101074", desc: "TSH (hormônio tireoestimulante)", type: "Exame laboratorial", porte: "2A", detail: "Dosagem de TSH para avaliação da função tireoidiana." },
  { code: "20101082", desc: "T4 livre", type: "Exame laboratorial", porte: "2A", detail: "Dosagem de tiroxina livre para diagnóstico de disfunções tireoidianas." },
  { code: "20101031", desc: "Creatinina sérica", type: "Exame laboratorial", porte: "1A", detail: "Avaliação da função renal e cálculo de taxa de filtração glomerular." },
  { code: "20101023", desc: "Ureia sérica", type: "Exame laboratorial", porte: "1A", detail: "Avaliação da função renal e estado de hidratação." },
  { code: "20101066", desc: "Ácido úrico", type: "Exame laboratorial", porte: "1A", detail: "Dosagem para diagnóstico de gota e avaliação de função renal." },
  { code: "20101090", desc: "TGO/AST", type: "Exame laboratorial", porte: "1A", detail: "Enzima hepática para avaliação de lesão hepatocelular." },
  { code: "20101104", desc: "TGP/ALT", type: "Exame laboratorial", porte: "1A", detail: "Enzima hepática para avaliação de lesão hepatocelular." },
  { code: "20101112", desc: "Gama-GT", type: "Exame laboratorial", porte: "1A", detail: "Marcador de lesão hepática e colestase." },
  { code: "20101147", desc: "Potássio sérico", type: "Exame laboratorial", porte: "1A", detail: "Eletrólito essencial para função cardíaca e neuromuscular." },
  { code: "20101139", desc: "Sódio sérico", type: "Exame laboratorial", porte: "1A", detail: "Eletrólito essencial para equilíbrio hidro-eletrolítico." },
  { code: "20101155", desc: "Cálcio sérico", type: "Exame laboratorial", porte: "1A", detail: "Avaliação de distúrbios do metabolismo ósseo e função paratireoidiana." },
  { code: "20201014", desc: "Urina tipo 1 (EAS)", type: "Exame laboratorial", porte: "1A", detail: "Exame de urina rotina para rastreamento de infecções, diabetes e doenças renais." },
  { code: "20301012", desc: "Hemoglobina glicada (HbA1c)", type: "Exame laboratorial", porte: "2A", detail: "Monitoramento do controle glicêmico nos últimos 2-3 meses em diabéticos." },
  { code: "20401010", desc: "PSA total", type: "Exame laboratorial", porte: "2A", detail: "Marcador tumoral para rastreamento de câncer de próstata." },
  { code: "20501015", desc: "Vitamina D (25-OH)", type: "Exame laboratorial", porte: "3A", detail: "Dosagem para diagnóstico de deficiência de vitamina D." },
  { code: "20601018", desc: "Ferro sérico", type: "Exame laboratorial", porte: "1A", detail: "Avaliação de metabolismo do ferro e diagnóstico de anemia." },
  { code: "20601026", desc: "Ferritina sérica", type: "Exame laboratorial", porte: "2A", detail: "Principal marcador de reserva de ferro no organismo." },
  { code: "20701013", desc: "PCR (proteína C reativa)", type: "Exame laboratorial", porte: "1A", detail: "Marcador de inflamação sistêmica aguda e crônica." },
  { code: "20801016", desc: "INR / Tempo de protrombina", type: "Exame laboratorial", porte: "1A", detail: "Avaliação da via extrínseca da coagulação. Monitoramento de anticoagulação." },
  { code: "40801020", desc: "Radiografia de tórax (PA e perfil)", type: "Imagem", porte: "2B", detail: "Avaliação de parênquima pulmonar, silhueta cardíaca, mediastino e arcabouço costal." },
  { code: "40801012", desc: "Radiografia de coluna cervical", type: "Imagem", porte: "2B", detail: "Avaliação de alinhamento vertebral, fraturas e alterações degenerativas cervicais." },
  { code: "40801038", desc: "Radiografia de coluna lombar", type: "Imagem", porte: "2B", detail: "Avaliação de patologias da coluna lombossacra." },
  { code: "40801046", desc: "Radiografia de mão/punho", type: "Imagem", porte: "1B", detail: "Avaliação de fraturas, artrite e idade óssea." },
  { code: "40901017", desc: "Ultrassonografia de abdômen total", type: "Imagem", porte: "3B", detail: "Avaliação de fígado, vesícula, pâncreas, rins, baço e grandes vasos abdominais." },
  { code: "40901025", desc: "Ultrassonografia de tireoide", type: "Imagem", porte: "2B", detail: "Avaliação de nódulos tireoidianos, tireoidite e guia para punção." },
  { code: "40901033", desc: "Ultrassonografia mamária bilateral", type: "Imagem", porte: "3B", detail: "Complemento da mamografia para avaliação de nódulos mamários." },
  { code: "40901041", desc: "Ultrassonografia obstétrica", type: "Imagem", porte: "3B", detail: "Acompanhamento gestacional, avaliação de crescimento e vitalidade fetal." },
  { code: "40901059", desc: "Ultrassonografia pélvica transvaginal", type: "Imagem", porte: "3B", detail: "Avaliação de útero, ovários e estruturas pélvicas." },
  { code: "41001010", desc: "Tomografia de crânio", type: "Imagem", porte: "4B", detail: "Avaliação de AVC, trauma cranioencefálico, neoplasias e alterações estruturais cerebrais." },
  { code: "41001028", desc: "Tomografia de tórax", type: "Imagem", porte: "4B", detail: "Avaliação detalhada de parênquima pulmonar, mediastino e estruturas torácicas." },
  { code: "41001036", desc: "Tomografia de abdômen", type: "Imagem", porte: "4B", detail: "Avaliação de órgãos abdominais, massas e coleções." },
  { code: "41001044", desc: "Angiotomografia de coronárias", type: "Imagem", porte: "5B", detail: "Avaliação não invasiva de artérias coronárias para doença arterial coronariana." },
  { code: "41101014", desc: "Ressonância magnética de crânio", type: "Imagem", porte: "5B", detail: "Avaliação detalhada de estruturas cerebrais, tumores, doenças desmielinizantes." },
  { code: "41101022", desc: "Ressonância magnética de coluna", type: "Imagem", porte: "5B", detail: "Avaliação de hérnias discais, estenose de canal e patologias medulares." },
  { code: "41101030", desc: "Ressonância magnética de joelho", type: "Imagem", porte: "5B", detail: "Avaliação de meniscos, ligamentos cruzados e cartilagem articular." },
  { code: "40301010", desc: "Eletrocardiograma (ECG)", type: "Cardiologia", porte: "1B", detail: "Registro da atividade elétrica cardíaca em 12 derivações." },
  { code: "40301052", desc: "Ecocardiograma transtorácico", type: "Cardiologia", porte: "4B", detail: "Avaliação de estrutura e função cardíaca por ultrassom." },
  { code: "40301028", desc: "Teste ergométrico", type: "Cardiologia", porte: "3B", detail: "Avaliação de capacidade funcional e resposta cardiovascular ao esforço." },
  { code: "40301036", desc: "Holter 24 horas", type: "Cardiologia", porte: "3B", detail: "Monitoramento contínuo do ritmo cardíaco por 24 horas." },
  { code: "40301044", desc: "MAPA (monitoramento pressão)", type: "Cardiologia", porte: "3B", detail: "Registro de pressão arterial por 24 horas para diagnóstico de hipertensão." },
  { code: "40401014", desc: "Mamografia bilateral", type: "Imagem", porte: "3B", detail: "Rastreamento e diagnóstico de câncer de mama por radiografia de baixa dose." },
  { code: "40401022", desc: "Densitometria óssea", type: "Imagem", porte: "3B", detail: "Avaliação de densidade mineral óssea para diagnóstico de osteoporose." },
  { code: "30101012", desc: "Apendicectomia", type: "Procedimento cirúrgico", porte: "7C", detail: "Remoção cirúrgica do apêndice cecal por apendicite aguda." },
  { code: "30301017", desc: "Parto normal", type: "Procedimento cirúrgico", porte: "6C", detail: "Assistência ao parto vaginal, incluindo episiotomia se necessário." },
  { code: "30301025", desc: "Cesariana", type: "Procedimento cirúrgico", porte: "8C", detail: "Parto cirúrgico por via abdominal quando indicado clinicamente." },
  { code: "30201013", desc: "Colecistectomia videolaparoscópica", type: "Procedimento cirúrgico", porte: "9C", detail: "Remoção cirúrgica da vesícula biliar por técnica minimamente invasiva." },
  { code: "30401019", desc: "Herniorrafia inguinal", type: "Procedimento cirúrgico", porte: "6C", detail: "Correção cirúrgica de hérnia inguinal com ou sem tela." },
];

function TISSIntegration() {
  const [filter, setFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("todos");
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [aiResults, setAiResults] = useState<any[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSearched, setAiSearched] = useState(false);

  const types = ["todos", ...Array.from(new Set(TISS_DATA.map(t => t.type)))];

  const filtered = TISS_DATA.filter(t => {
    const matchText = t.code.includes(filter) || t.desc.toLowerCase().includes(filter.toLowerCase());
    const matchType = typeFilter === "todos" || t.type === typeFilter;
    return matchText && matchType;
  });

  const searchWithAI = async () => {
    if (!filter.trim()) return;
    setAiLoading(true);
    setAiSearched(true);
    try {
      const result = await callAI(filter, "search_procedure");
      try {
        const parsed = JSON.parse(result);
        setAiResults(Array.isArray(parsed) ? parsed : []);
      } catch {
        const match = result.match(/\[[\s\S]*\]/);
        if (match) setAiResults(JSON.parse(match[0]));
        else setAiResults([]);
      }
    } catch {
      setAiResults([]);
    }
    setAiLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Building2 className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">TISS / ANS</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Tabela TISS — busque qualquer procedimento com IA.</p>
      </div>
      <div className="flex gap-2">
        <Input
          placeholder="Buscar por código ou procedimento..."
          value={filter}
          onChange={e => { setFilter(e.target.value); setAiSearched(false); setAiResults([]); }}
          onKeyDown={e => e.key === "Enter" && searchWithAI()}
          className="flex-1"
        />
        <select
          className="px-3 py-2 rounded-md border border-input bg-background text-sm"
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
        >
          {types.map(t => <option key={t} value={t}>{t === "todos" ? "Todos os tipos" : t}</option>)}
        </select>
        <Button onClick={searchWithAI} disabled={aiLoading} variant="outline">
          {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Sparkles className="h-4 w-4 mr-1" /> Buscar com IA</>}
        </Button>
      </div>

      {/* AI Results */}
      {aiResults.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Procedimentos encontrados pela IA</h3>
          </div>
          <div className="rounded-lg border border-primary/20 overflow-hidden">
            <div className="grid grid-cols-[90px_1fr_130px_50px] bg-primary/5 px-4 py-2 text-xs font-semibold text-muted-foreground">
              <span>Código</span><span>Descrição</span><span>Tipo</span><span>Porte</span>
            </div>
            {aiResults.map((t, i) => (
              <div key={i}>
                <div
                  className="grid grid-cols-[90px_1fr_130px_50px] px-4 py-2.5 border-t border-border text-sm hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => setExpandedIdx(expandedIdx === i + 1000 ? null : i + 1000)}
                >
                  <code className="text-xs font-mono text-primary">{t.code}</code>
                  <span className="text-xs">{t.description || t.desc}</span>
                  <Badge variant="outline" className="text-[9px] w-fit">{t.type}</Badge>
                  <span className="text-[10px] text-muted-foreground">{t.porte || "—"}</span>
                </div>
                {expandedIdx === i + 1000 && t.detail && (
                  <div className="px-4 py-3 bg-muted/30 border-t border-border">
                    <p className="text-xs text-foreground">{t.detail}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {aiSearched && aiResults.length === 0 && !aiLoading && (
        <p className="text-sm text-muted-foreground text-center py-4">Nenhum procedimento encontrado pela IA para "{filter}".</p>
      )}

      {/* Static TISS data */}
      <div className={aiResults.length > 0 ? "border-t border-border pt-4" : ""}>
        {aiResults.length > 0 && <h3 className="text-sm font-semibold text-muted-foreground mb-3">Base local TISS</h3>}
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="grid grid-cols-[90px_1fr_130px_50px] bg-muted px-4 py-2 text-xs font-semibold text-muted-foreground">
            <span>Código</span><span>Descrição</span><span>Tipo</span><span>Porte</span>
          </div>
          <ScrollArea className="max-h-[600px]">
            {filtered.map((t, i) => (
              <div key={i}>
                <div
                  className="grid grid-cols-[90px_1fr_130px_50px] px-4 py-2.5 border-t border-border text-sm hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => setExpandedIdx(expandedIdx === i ? null : i)}
                >
                  <code className="text-xs font-mono text-primary">{t.code}</code>
                  <span className="text-xs">{t.desc}</span>
                  <Badge variant="outline" className="text-[9px] w-fit">{t.type}</Badge>
                  <span className="text-[10px] text-muted-foreground">{t.porte}</span>
                </div>
                {expandedIdx === i && (
                  <div className="px-4 py-3 bg-muted/30 border-t border-border">
                    <p className="text-xs text-foreground">{t.detail}</p>
                  </div>
                )}
              </div>
            ))}
            {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Nenhum procedimento na base local. Use "Buscar com IA" para pesquisar.</p>}
          </ScrollArea>
        </div>
        <p className="text-[10px] text-muted-foreground text-center mt-2">{filtered.length} procedimentos na base local de {TISS_DATA.length} total</p>
      </div>
    </div>
  );
}

/* ─── Router ─── */
export default function HealthIntegration() {
  const { type } = useParams<{ type: string }>();

  switch (type) {
    case "openfda": return <OpenFDAIntegration />;
    case "pubmed": return <PubMedIntegration />;
    case "fhir": return <FHIRIntegration />;
    case "icd11": return <ICD11Integration />;
    case "anvisa": return <ANVISAIntegration />;
    case "tiss": return <TISSIntegration />;
    default: return <Navigate to="/health" replace />;
  }
}
