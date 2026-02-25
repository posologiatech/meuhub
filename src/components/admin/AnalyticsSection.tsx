import { BarChart3, Globe, FolderOpen, ToggleRight, TrendingUp } from "lucide-react";
import type { Service, Category } from "@/hooks/useServices";

interface AnalyticsSectionProps {
  services: Service[];
  categories: Category[];
}

export function AnalyticsSection({ services, categories }: AnalyticsSectionProps) {
  const activeServices = services.filter((s) => s.is_active).length;
  const inactiveServices = services.filter((s) => !s.is_active).length;

  // Services per category
  const perCategory = categories.map((cat) => ({
    name: cat.name,
    count: services.filter((s) => s.category_id === cat.id).length,
  }));

  const uncategorized = services.filter((s) => !s.category_id).length;

  // Most recent service
  const sorted = [...services].sort(
    (a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
  );
  const newest = sorted[0];

  const maxCount = Math.max(...perCategory.map((c) => c.count), 1);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold text-foreground">Analytics</h2>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Globe className="h-4 w-4" />
            <span className="text-sm">Total de Serviços</span>
          </div>
          <p className="mt-2 text-3xl font-bold text-foreground">{services.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ToggleRight className="h-4 w-4" />
            <span className="text-sm">Ativos</span>
          </div>
          <p className="mt-2 text-3xl font-bold text-accent">{activeServices}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ToggleRight className="h-4 w-4 opacity-40" />
            <span className="text-sm">Inativos</span>
          </div>
          <p className="mt-2 text-3xl font-bold text-destructive">{inactiveServices}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <FolderOpen className="h-4 w-4" />
            <span className="text-sm">Categorias</span>
          </div>
          <p className="mt-2 text-3xl font-bold text-foreground">{categories.length}</p>
        </div>
      </div>

      {/* Bar chart - services per category */}
      <div className="rounded-xl border border-border bg-card p-6">
        <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Serviços por Categoria
        </h3>
        <div className="space-y-3">
          {perCategory.map((item) => (
            <div key={item.name} className="flex items-center gap-3">
              <span className="w-36 truncate text-sm text-foreground">{item.name}</span>
              <div className="flex-1 h-6 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${(item.count / maxCount) * 100}%` }}
                />
              </div>
              <span className="w-8 text-right text-sm font-semibold text-foreground">{item.count}</span>
            </div>
          ))}
          {uncategorized > 0 && (
            <div className="flex items-center gap-3">
              <span className="w-36 truncate text-sm text-muted-foreground italic">Sem categoria</span>
              <div className="flex-1 h-6 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-muted-foreground/30 transition-all"
                  style={{ width: `${(uncategorized / maxCount) * 100}%` }}
                />
              </div>
              <span className="w-8 text-right text-sm font-semibold text-muted-foreground">{uncategorized}</span>
            </div>
          )}
        </div>
      </div>

      {/* Latest added */}
      {newest && (
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-muted-foreground mb-2">
            <TrendingUp className="h-4 w-4" />
            <span className="text-sm">Último serviço adicionado</span>
          </div>
          <p className="font-semibold text-foreground">{newest.name}</p>
          <p className="text-sm text-muted-foreground truncate">{newest.url}</p>
        </div>
      )}
    </div>
  );
}
