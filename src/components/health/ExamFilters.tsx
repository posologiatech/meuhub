import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Filter, X } from "lucide-react";

export interface FilterConfig {
  key: string;
  label: string;
  allLabel: string;
  options: { value: string; label: string }[];
}

interface ExamFiltersProps {
  filters: FilterConfig[];
  values: Record<string, string>;
  onValueChange: (key: string, value: string) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  totalCount: number;
  filteredCount: number;
  itemLabel?: string;
}

export default function ExamFilters({
  filters, values, onValueChange, searchValue, onSearchChange, totalCount, filteredCount, itemLabel = "item"
}: ExamFiltersProps) {
  const hasActiveFilters = Object.values(values).some(v => v !== "all") || searchValue.trim() !== "";

  const clearAll = () => {
    filters.forEach(f => onValueChange(f.key, "all"));
    onSearchChange("");
  };

  return (
    <Card className="mb-4">
      <CardContent className="p-3">
        <div className="flex items-center gap-2 mb-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">Filtros</span>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" className="h-6 text-xs ml-auto" onClick={clearAll}>
              <X className="h-3 w-3 mr-1" /> Limpar
            </Button>
          )}
        </div>
        <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-${Math.min(filters.length + 1, 5)} gap-2`}>
          {filters.map(f => (
            <Select key={f.key} value={values[f.key] || "all"} onValueChange={(v) => onValueChange(f.key, v)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder={f.label} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{f.allLabel}</SelectItem>
                {f.options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          ))}
          <Input
            placeholder="Buscar..."
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-8 text-xs"
          />
        </div>
        {hasActiveFilters && (
          <p className="text-xs text-muted-foreground mt-2">
            {filteredCount} de {totalCount} {itemLabel}{totalCount !== 1 ? "s" : ""}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
