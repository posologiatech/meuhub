import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { iconMap } from "@/lib/icons";
import type { Service, Category } from "@/hooks/useServices";

interface ServiceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  service?: Service | null;
  categories: Category[];
  onSave: (data: Partial<Service>) => Promise<void>;
}

export function ServiceFormDialog({ open, onOpenChange, service, categories, onSave }: ServiceFormDialogProps) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [icon, setIcon] = useState("Globe");
  const [isActive, setIsActive] = useState(true);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [metricsEndpoint, setMetricsEndpoint] = useState("");
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [databaseAccount, setDatabaseAccount] = useState("");
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [repositoryAccount, setRepositoryAccount] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (service) {
      setName(service.name);
      setUrl(service.url);
      setDescription(service.description || "");
      setCategoryId(service.category_id || "");
      setIcon(service.icon || "Globe");
      setIsActive(service.is_active);
      setDisplayOrder(service.display_order);
      setMetricsEndpoint(service.metrics_endpoint || "");
      setDatabaseUrl(service.database_url || "");
      setDatabaseAccount(service.database_account || "");
      setRepositoryUrl(service.repository_url || "");
      setRepositoryAccount(service.repository_account || "");
    } else {
      setName("");
      setUrl("");
      setDescription("");
      setCategoryId("");
      setIcon("Globe");
      setIsActive(true);
      setDisplayOrder(0);
      setMetricsEndpoint("");
      setDatabaseUrl("");
      setDatabaseAccount("");
      setRepositoryUrl("");
      setRepositoryAccount("");
    }
  }, [service, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        name,
        url,
        description: description || null,
        category_id: categoryId || null,
        icon,
        is_active: isActive,
        display_order: displayOrder,
        metrics_endpoint: metricsEndpoint || null,
        database_url: databaseUrl || null,
        database_account: databaseAccount || null,
        repository_url: repositoryUrl || null,
        repository_account: repositoryAccount || null,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const iconNames = Object.keys(iconMap);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{service ? "Editar Serviço" : "Novo Serviço"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome *</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="url">Endereço (URL) *</Label>
            <Input id="url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} required placeholder="https://..." />
          </div>

          <div className="space-y-2">
            <Label htmlFor="metricsEndpoint">Endpoint de Métricas (PULL)</Label>
            <Input
              id="metricsEndpoint"
              type="url"
              value={metricsEndpoint}
              onChange={(e) => setMetricsEndpoint(e.target.value)}
              placeholder="https://meuservico.com/api/metrics"
            />
            <p className="text-xs text-muted-foreground">
              Endpoint GET que retorna JSON com as métricas do serviço. Deixe vazio para usar apenas PUSH.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="databaseUrl">Banco de Dados (URL)</Label>
              <Input
                id="databaseUrl"
                type="url"
                value={databaseUrl}
                onChange={(e) => setDatabaseUrl(e.target.value)}
                placeholder="https://supabase.com/dashboard/project/..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="databaseAccount">Conta do Banco</Label>
              <Input
                id="databaseAccount"
                value={databaseAccount}
                onChange={(e) => setDatabaseAccount(e.target.value)}
                placeholder="ex: conta@posologia.app"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="repositoryUrl">Repositório (URL)</Label>
              <Input
                id="repositoryUrl"
                type="url"
                value={repositoryUrl}
                onChange={(e) => setRepositoryUrl(e.target.value)}
                placeholder="https://github.com/org/repo"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="repositoryAccount">Conta do Repositório</Label>
              <Input
                id="repositoryAccount"
                value={repositoryAccount}
                onChange={(e) => setRepositoryAccount(e.target.value)}
                placeholder="ex: github.com/posologia"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>


          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Ícone</Label>
              <Select value={icon} onValueChange={setIcon}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {iconNames.map((name) => {
                    const IconComp = iconMap[name];
                    return (
                      <SelectItem key={name} value={name}>
                        <span className="flex items-center gap-2">
                          <IconComp className="h-4 w-4" />
                          {name}
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="order">Ordem de exibição</Label>
              <Input id="order" type="number" value={displayOrder} onChange={(e) => setDisplayOrder(Number(e.target.value))} />
            </div>

            <div className="flex items-center gap-3 pt-6">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              <Label>Ativo</Label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando..." : service ? "Salvar" : "Cadastrar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
