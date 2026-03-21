import { useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Loader2, Search, ExternalLink, AlertTriangle, Pill, Globe, Shield,
  Building2, FileText, BookOpen, Activity, Heart
} from "lucide-react";

/* ─── OpenFDA ─── */
function OpenFDAIntegration() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `https://api.fda.gov/drug/label.json?search=openfda.brand_name:"${encodeURIComponent(query)}"+openfda.generic_name:"${encodeURIComponent(query)}"&limit=10`
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (errData?.error?.code === "NOT_FOUND") { setResults([]); setLoading(false); return; }
        throw new Error("API error");
      }
      const data = await res.json();
      setResults(data.results || []);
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
        <p className="text-sm text-muted-foreground">Pesquise bulas, eventos adversos e informações de medicamentos aprovados pela FDA.</p>
      </div>
      <div className="flex gap-2">
        <Input
          placeholder="Nome do medicamento (ex: aspirin, metformin, ibuprofen)..."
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
        <p className="text-sm text-muted-foreground text-center py-8">Nenhum resultado. Tente em inglês (ex: "aspirin").</p>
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
                <p className="text-xs">{r.indications_and_usage[0].substring(0, 400)}{r.indications_and_usage[0].length > 400 ? "..." : ""}</p>
              </div>
            )}
            {r.warnings?.[0] && (
              <div className="mt-2 p-2 rounded bg-destructive/5 border border-destructive/10">
                <p className="text-xs font-medium text-destructive mb-1 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> Advertências
                </p>
                <p className="text-xs">{r.warnings[0].substring(0, 300)}...</p>
              </div>
            )}
            {r.openfda?.application_number?.[0] && (
              <a
                href={`https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=${r.openfda.application_number[0].replace(/[A-Z]/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
              >
                Ver na FDA <ExternalLink className="h-3 w-3" />
              </a>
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
      const searchRes = await fetch(
        `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=10&sort=relevance&term=${encodeURIComponent(query)}`
      );
      const searchData = await searchRes.json();
      const ids = searchData.esearchresult?.idlist || [];
      if (ids.length === 0) { setArticles([]); setLoading(false); return; }

      const summaryRes = await fetch(
        `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`
      );
      const summaryData = await summaryRes.json();
      const results = ids.map((id: string) => summaryData.result?.[id]).filter(Boolean);
      setArticles(results);
    } catch {
      setArticles([]);
    }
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
        <p className="text-sm text-muted-foreground">Busque artigos científicos e evidências clínicas do maior banco de dados biomédico do mundo.</p>
      </div>
      <div className="flex gap-2">
        <Input
          placeholder="Pesquisar artigos (ex: diabetes treatment, COVID-19 vaccine)..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === "Enter" && search()}
        />
        <Button onClick={search} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        </Button>
      </div>
      {articles.length === 0 && !loading && query && (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhum artigo encontrado.</p>
      )}
      {articles.map((a, i) => (
        <Card key={i}>
          <CardContent className="p-4 space-y-2">
            <a
              href={`https://pubmed.ncbi.nlm.nih.gov/${a.uid}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sm text-foreground hover:text-primary transition-colors"
            >
              {a.title}
            </a>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-[10px]">{a.source}</Badge>
              {a.pubdate && <span className="text-xs text-muted-foreground">{a.pubdate}</span>}
              <span className="text-xs text-muted-foreground">PMID: {a.uid}</span>
            </div>
            {a.authors && (
              <p className="text-xs text-muted-foreground">
                {a.authors.slice(0, 3).map((au: any) => au.name).join(", ")}
                {a.authors.length > 3 && ` et al.`}
              </p>
            )}
            <a
              href={`https://pubmed.ncbi.nlm.nih.gov/${a.uid}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              Ver no PubMed <ExternalLink className="h-3 w-3" />
            </a>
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
      const res = await fetch(
        `https://hapi.fhir.org/baseR4/${resourceType}?${params}_count=10&_format=json`
      );
      const data = await res.json();
      setPatients(data.entry?.map((e: any) => e.resource) || []);
    } catch {
      setPatients([]);
    }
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
        <p className="text-sm text-muted-foreground">Interoperabilidade com prontuários eletrônicos, hospitais e laboratórios via padrão FHIR R4.</p>
        <p className="text-xs text-muted-foreground mt-1">Servidor de teste: hapi.fhir.org (dados fictícios para demonstração)</p>
      </div>
      <div className="flex gap-2">
        <select
          className="px-3 py-2 rounded-md border border-input bg-background text-sm"
          value={resourceType}
          onChange={e => setResourceType(e.target.value)}
        >
          <option value="Patient">Patient</option>
          <option value="Observation">Observation</option>
          <option value="Condition">Condition</option>
          <option value="MedicationRequest">MedicationRequest</option>
        </select>
        <Input
          placeholder="Pesquisar por nome (Patient) ou código..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === "Enter" && search()}
        />
        <Button onClick={search} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        </Button>
      </div>
      {patients.length === 0 && !loading && (
        <p className="text-sm text-muted-foreground text-center py-8">Clique em buscar para carregar recursos FHIR.</p>
      )}
      {patients.map((p, i) => (
        <Card key={i}>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">
                {resourceType === "Patient"
                  ? (p.name?.[0]?.given?.join(" ") || "") + " " + (p.name?.[0]?.family || "")
                  : p.code?.text || p.code?.coding?.[0]?.display || p.resourceType}
              </h3>
              <Badge variant="outline" className="text-[10px]">{p.resourceType}</Badge>
            </div>
            {p.birthDate && <p className="text-xs text-muted-foreground">Nascimento: {p.birthDate}</p>}
            {p.gender && <p className="text-xs text-muted-foreground">Gênero: {p.gender}</p>}
            {p.valueQuantity && (
              <p className="text-xs">Valor: {p.valueQuantity.value} {p.valueQuantity.unit}</p>
            )}
            <details className="mt-2">
              <summary className="text-xs text-primary cursor-pointer">Ver JSON</summary>
              <pre className="mt-2 p-2 rounded bg-muted text-[10px] overflow-x-auto max-h-40">
                {JSON.stringify(p, null, 2)}
              </pre>
            </details>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ─── ICD-11 ─── */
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
  const filtered = ICD11_CATEGORIES.filter(
    c => c.title.toLowerCase().includes(filter.toLowerCase()) || c.examples.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <FileText className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">ICD-11 (OMS)</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Classificação Internacional de Doenças — 11ª Revisão da OMS. Padronize diagnósticos e condições clínicas.</p>
      </div>
      <Input
        placeholder="Filtrar categorias (ex: diabetes, coração, respiratório)..."
        value={filter}
        onChange={e => setFilter(e.target.value)}
      />
      <div className="grid gap-3">
        {filtered.map(c => (
          <Card key={c.code}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-sm">{c.title}</h3>
                <Badge variant="outline">Cap. {c.code}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">Exemplos: {c.examples}</p>
              <a
                href={`https://icd.who.int/browse/2024-01/mms/en#${c.code}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2"
              >
                Explorar no ICD-11 Browser <ExternalLink className="h-3 w-3" />
              </a>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ─── ANVISA ─── */
const ANVISA_CLASSES = [
  { name: "Anti-hipertensivos", examples: "Losartana, Enalapril, Amlodipino", reg: "Categoria C1" },
  { name: "Antidiabéticos", examples: "Metformina, Glibenclamida, Insulina", reg: "Categoria C1" },
  { name: "Antibióticos", examples: "Amoxicilina, Azitromicina, Ciprofloxacino", reg: "Categoria C1 (receita)" },
  { name: "Anti-inflamatórios", examples: "Ibuprofeno, Diclofenaco, Nimesulida", reg: "MIP / C1" },
  { name: "Antidepressivos", examples: "Fluoxetina, Sertralina, Escitalopram", reg: "Categoria C1" },
  { name: "Anticoagulantes", examples: "Warfarina, Rivaroxabana, Enoxaparina", reg: "Categoria C1" },
  { name: "Estatinas", examples: "Sinvastatina, Atorvastatina, Rosuvastatina", reg: "Categoria C1" },
  { name: "Analgésicos", examples: "Paracetamol, Dipirona, Tramadol", reg: "MIP / C1 / A2" },
  { name: "Hormônios tireoidianos", examples: "Levotiroxina", reg: "Categoria C1" },
  { name: "Imunobiológicos", examples: "Adalimumabe, Infliximabe, Rituximabe", reg: "Categoria C1 (biológico)" },
];

function ANVISAIntegration() {
  const [filter, setFilter] = useState("");
  const filtered = ANVISA_CLASSES.filter(
    c => c.name.toLowerCase().includes(filter.toLowerCase()) || c.examples.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">ANVISA</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Referência regulatória de medicamentos no Brasil. Consulte classes terapêuticas, categorias e registros.</p>
      </div>
      <Input
        placeholder="Filtrar por classe ou medicamento..."
        value={filter}
        onChange={e => setFilter(e.target.value)}
      />
      <div className="grid gap-3">
        {filtered.map((c, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-sm">{c.name}</h3>
                <Badge variant="outline" className="text-[10px]">{c.reg}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">Exemplos: {c.examples}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <p className="text-sm font-medium text-foreground mb-2">Consulta completa de medicamentos</p>
          <p className="text-xs text-muted-foreground mb-3">Para consultar registros específicos, bulas e alertas sanitários, acesse o portal oficial da ANVISA.</p>
          <a
            href="https://consultas.anvisa.gov.br/#/medicamentos/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline font-medium"
          >
            Acessar Portal ANVISA <ExternalLink className="h-4 w-4" />
          </a>
        </CardContent>
      </Card>
    </div>
  );
}

/* ─── TISS/ANS ─── */
const TISS_TABLES = [
  { code: "10101012", desc: "Consulta em consultório (no horário normal)", type: "Consulta" },
  { code: "10101039", desc: "Consulta em domicílio", type: "Consulta" },
  { code: "20101015", desc: "Hemograma completo", type: "Exame laboratorial" },
  { code: "20101058", desc: "Glicose", type: "Exame laboratorial" },
  { code: "20101040", desc: "Colesterol total", type: "Exame laboratorial" },
  { code: "20101074", desc: "TSH", type: "Exame laboratorial" },
  { code: "20101082", desc: "T4 livre", type: "Exame laboratorial" },
  { code: "40801020", desc: "Radiografia de tórax (PA e perfil)", type: "Imagem" },
  { code: "40901017", desc: "Ultrassonografia de abdômen total", type: "Imagem" },
  { code: "41001010", desc: "Tomografia de crânio", type: "Imagem" },
  { code: "41101014", desc: "Ressonância magnética de crânio", type: "Imagem" },
  { code: "40301010", desc: "Eletrocardiograma", type: "Cardiologia" },
  { code: "40301052", desc: "Ecocardiograma", type: "Cardiologia" },
  { code: "30101012", desc: "Apendicectomia", type: "Procedimento cirúrgico" },
  { code: "30301017", desc: "Parto normal", type: "Procedimento cirúrgico" },
];

function TISSIntegration() {
  const [filter, setFilter] = useState("");
  const filtered = TISS_TABLES.filter(
    t => t.code.includes(filter) || t.desc.toLowerCase().includes(filter.toLowerCase()) || t.type.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Building2 className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">TISS / ANS</h1>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Ativo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Padrão TISS (Troca de Informação em Saúde Suplementar) da ANS para comunicação com operadoras de saúde.</p>
      </div>
      <Input
        placeholder="Buscar por código ou procedimento (ex: hemograma, consulta, 20101015)..."
        value={filter}
        onChange={e => setFilter(e.target.value)}
      />
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="grid grid-cols-[100px_1fr_140px] bg-muted px-4 py-2 text-xs font-semibold text-muted-foreground">
          <span>Código</span>
          <span>Descrição</span>
          <span>Tipo</span>
        </div>
        <ScrollArea className="max-h-[500px]">
          {filtered.map((t, i) => (
            <div key={i} className="grid grid-cols-[100px_1fr_140px] px-4 py-2.5 border-t border-border text-sm hover:bg-muted/50">
              <code className="text-xs font-mono text-primary">{t.code}</code>
              <span className="text-xs">{t.desc}</span>
              <Badge variant="outline" className="text-[9px] w-fit">{t.type}</Badge>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">Nenhum procedimento encontrado.</p>
          )}
        </ScrollArea>
      </div>
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <p className="text-sm font-medium text-foreground mb-2">Tabela TISS completa</p>
          <p className="text-xs text-muted-foreground mb-3">A tabela completa contém milhares de procedimentos. Consulte a versão oficial no site da ANS.</p>
          <a
            href="https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline font-medium"
          >
            Acessar Portal ANS <ExternalLink className="h-4 w-4" />
          </a>
        </CardContent>
      </Card>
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
