import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Pill, Plus } from "lucide-react";

// Local medication database (expandable)
const MEDICATIONS_DB = [
  { name: "Paracetamol", presentation: "500mg Comprimido", type: "Genérico", category: "Analgésico" },
  { name: "Paracetamol", presentation: "750mg Comprimido", type: "Genérico", category: "Analgésico" },
  { name: "Tylenol", presentation: "750mg Comprimido", type: "Referência", category: "Analgésico" },
  { name: "Ibuprofeno", presentation: "400mg Comprimido", type: "Genérico", category: "Anti-inflamatório" },
  { name: "Ibuprofeno", presentation: "600mg Comprimido", type: "Genérico", category: "Anti-inflamatório" },
  { name: "Advil", presentation: "400mg Cápsula", type: "Referência", category: "Anti-inflamatório" },
  { name: "Dipirona Sódica", presentation: "500mg Comprimido", type: "Genérico", category: "Analgésico" },
  { name: "Dipirona Sódica", presentation: "500mg/mL Gotas", type: "Genérico", category: "Analgésico" },
  { name: "Novalgina", presentation: "500mg Comprimido", type: "Referência", category: "Analgésico" },
  { name: "Amoxicilina", presentation: "500mg Cápsula", type: "Genérico", category: "Antibiótico" },
  { name: "Amoxicilina", presentation: "875mg Comprimido", type: "Genérico", category: "Antibiótico" },
  { name: "Amoxil", presentation: "500mg Cápsula", type: "Referência", category: "Antibiótico" },
  { name: "Azitromicina", presentation: "500mg Comprimido", type: "Genérico", category: "Antibiótico" },
  { name: "Zitromax", presentation: "500mg Comprimido", type: "Referência", category: "Antibiótico" },
  { name: "Losartana Potássica", presentation: "50mg Comprimido", type: "Genérico", category: "Anti-hipertensivo" },
  { name: "Losartana Potássica", presentation: "100mg Comprimido", type: "Genérico", category: "Anti-hipertensivo" },
  { name: "Cozaar", presentation: "50mg Comprimido", type: "Referência", category: "Anti-hipertensivo" },
  { name: "Atenolol", presentation: "25mg Comprimido", type: "Genérico", category: "Betabloqueador" },
  { name: "Atenolol", presentation: "50mg Comprimido", type: "Genérico", category: "Betabloqueador" },
  { name: "Metformina", presentation: "500mg Comprimido", type: "Genérico", category: "Antidiabético" },
  { name: "Metformina", presentation: "850mg Comprimido", type: "Genérico", category: "Antidiabético" },
  { name: "Glifage", presentation: "850mg Comprimido", type: "Referência", category: "Antidiabético" },
  { name: "Omeprazol", presentation: "20mg Cápsula", type: "Genérico", category: "Antiulceroso" },
  { name: "Losec", presentation: "20mg Cápsula", type: "Referência", category: "Antiulceroso" },
  { name: "Sinvastatina", presentation: "20mg Comprimido", type: "Genérico", category: "Hipolipemiante" },
  { name: "Sinvastatina", presentation: "40mg Comprimido", type: "Genérico", category: "Hipolipemiante" },
  { name: "Zocor", presentation: "20mg Comprimido", type: "Referência", category: "Hipolipemiante" },
  { name: "Fluoxetina", presentation: "20mg Cápsula", type: "Genérico", category: "Antidepressivo" },
  { name: "Prozac", presentation: "20mg Cápsula", type: "Referência", category: "Antidepressivo" },
  { name: "Sertralina", presentation: "50mg Comprimido", type: "Genérico", category: "Antidepressivo" },
  { name: "Zoloft", presentation: "50mg Comprimido", type: "Referência", category: "Antidepressivo" },
  { name: "Prednisona", presentation: "5mg Comprimido", type: "Genérico", category: "Corticosteroide" },
  { name: "Prednisona", presentation: "20mg Comprimido", type: "Genérico", category: "Corticosteroide" },
  { name: "Dexametasona", presentation: "4mg Comprimido", type: "Genérico", category: "Corticosteroide" },
  { name: "Clonazepam", presentation: "0,5mg Comprimido", type: "Genérico", category: "Benzodiazepínico ⚠️" },
  { name: "Clonazepam", presentation: "2mg Comprimido", type: "Genérico", category: "Benzodiazepínico ⚠️" },
  { name: "Rivotril", presentation: "2mg Comprimido", type: "Referência", category: "Benzodiazepínico ⚠️" },
  { name: "Lorazepam", presentation: "2mg Comprimido", type: "Genérico", category: "Benzodiazepínico ⚠️" },
  { name: "AAS", presentation: "100mg Comprimido", type: "Genérico", category: "Antiagregante" },
  { name: "Levotiroxina", presentation: "25mcg Comprimido", type: "Genérico", category: "Hormônio Tireoidiano" },
  { name: "Levotiroxina", presentation: "50mcg Comprimido", type: "Genérico", category: "Hormônio Tireoidiano" },
  { name: "Puran T4", presentation: "50mcg Comprimido", type: "Referência", category: "Hormônio Tireoidiano" },
  { name: "Hidroclorotiazida", presentation: "25mg Comprimido", type: "Genérico", category: "Diurético" },
  { name: "Enalapril", presentation: "10mg Comprimido", type: "Genérico", category: "IECA" },
  { name: "Enalapril", presentation: "20mg Comprimido", type: "Genérico", category: "IECA" },
  { name: "Anlodipino", presentation: "5mg Comprimido", type: "Genérico", category: "Bloq. Canal de Cálcio" },
  { name: "Anlodipino", presentation: "10mg Comprimido", type: "Genérico", category: "Bloq. Canal de Cálcio" },
];

interface Props {
  onSelect: (medication: { name: string; presentation: string; type: string; category: string }) => void;
}

export default function MedicationSearch({ onSelect }: Props) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    if (query.length < 2) return [];
    const q = query.toLowerCase();
    return MEDICATIONS_DB.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.presentation.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    ).slice(0, 15);
  }, [query]);

  const typeColor = (type: string) => {
    switch (type) {
      case "Genérico": return "bg-emerald-500/10 text-emerald-700 border-emerald-500/20";
      case "Referência": return "bg-blue-500/10 text-blue-700 border-blue-500/20";
      case "Similar": return "bg-amber-500/10 text-amber-700 border-amber-500/20";
      default: return "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar medicamento (ex: Amoxicilina, Losartana...)"
          className="pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {results.length > 0 && (
        <ScrollArea className="max-h-64 border rounded-lg">
          <div className="divide-y">
            {results.map((med, i) => (
              <button
                key={`${med.name}-${med.presentation}-${i}`}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/50 text-left transition-colors"
                onClick={() => {
                  onSelect(med);
                  setQuery("");
                }}
              >
                <div className="flex items-center gap-2">
                  <Pill className="h-3.5 w-3.5 text-primary shrink-0" />
                  <div>
                    <p className="text-sm font-medium">{med.name}</p>
                    <p className="text-xs text-muted-foreground">{med.presentation}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={`text-[10px] ${typeColor(med.type)}`}>
                    {med.type}
                  </Badge>
                  <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      )}

      {query.length >= 2 && results.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-3">
          Nenhum medicamento encontrado. Você pode digitar manualmente.
        </p>
      )}
    </div>
  );
}
