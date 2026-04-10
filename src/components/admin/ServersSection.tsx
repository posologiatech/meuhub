import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  Plus, Server, Pencil, Trash2, ExternalLink, Wifi, WifiOff, Wrench,
  HelpCircle, Database, MonitorPlay, HardDrive, Activity, MoreVertical,
  Star, StarOff, Globe, RefreshCw, Loader2,
} from "lucide-react";

interface ServerApp {
  id: string;
  name: string;
  url: string;
  description: string;
  icon_url: string;
  ip_address: string;
  port: string;
  protocol: string;
  status: string;
  server_type: string;
  cpu_usage: number | null;
  memory_usage: number | null;
  disk_usage: number | null;
  os: string;
  notes: string;
  is_favorite: boolean;
  display_order: number;
  last_checked_at: string | null;
  created_at: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Wifi }> = {
  online: { label: "Online", color: "bg-green-500/10 text-green-500 border-green-500/20", icon: Wifi },
  offline: { label: "Offline", color: "bg-red-500/10 text-red-500 border-red-500/20", icon: WifiOff },
  maintenance: { label: "Manutenção", color: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20", icon: Wrench },
  local_unreachable: { label: "Rede Local", color: "bg-blue-500/10 text-blue-500 border-blue-500/20", icon: Globe },
  unknown: { label: "Desconhecido", color: "bg-muted text-muted-foreground border-border", icon: HelpCircle },
};

const TYPE_CONFIG: Record<string, { label: string; icon: typeof Server }> = {
  application: { label: "Aplicação", icon: MonitorPlay },
  database: { label: "Banco de Dados", icon: Database },
  media: { label: "Mídia", icon: MonitorPlay },
  storage: { label: "Armazenamento", icon: HardDrive },
  monitoring: { label: "Monitoramento", icon: Activity },
  other: { label: "Outro", icon: Server },
};

const emptyServer = {
  name: "", url: "", description: "", icon_url: "", ip_address: "", port: "",
  protocol: "https", status: "online", server_type: "application", os: "", notes: "",
};

export function ServersSection() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ServerApp | null>(null);
  const [form, setForm] = useState(emptyServer);
  const [filter, setFilter] = useState("all");
  const [checking, setChecking] = useState(false);

  const { data: servers = [] } = useQuery({
    queryKey: ["admin-servers"],
    queryFn: async () => {
      const { data } = await supabase.from("admin_servers").select("*").order("display_order");
      return (data || []) as ServerApp[];
    },
    enabled: !!user,
  });

  const filtered = filter === "all" ? servers : servers.filter(s => s.server_type === filter);

  const normalizeUrl = useCallback((rawUrl: string, fallbackProtocol = "http") => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";
    return /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `${fallbackProtocol}://${trimmed}`;
  }, []);

  const parseUrl = useCallback((rawUrl: string, fallbackProtocol = "http") => {
    try {
      const normalized = normalizeUrl(rawUrl, fallbackProtocol);
      const u = new URL(normalized);
      const protocol = u.protocol.replace(":", "");
      const port = u.port || (protocol === "https" ? "443" : protocol === "http" ? "80" : "");
      const ip = u.hostname;
      return { protocol, port, ip_address: ip, normalizedUrl: normalized };
    } catch {
      return null;
    }
  }, [normalizeUrl]);

  const handleUrlChange = (rawUrl: string) => {
    setForm(f => {
      const parsed = parseUrl(rawUrl, f.protocol || "http");
      if (parsed) {
        return { ...f, url: rawUrl, protocol: parsed.protocol, port: parsed.port, ip_address: parsed.ip_address };
      }
      return { ...f, url: rawUrl };
    });
  };

  const openNew = () => { setEditing(null); setForm(emptyServer); setFormOpen(true); };
  const openEdit = (s: ServerApp) => {
    setEditing(s);
    setForm({
      name: s.name, url: s.url, description: s.description || "", icon_url: s.icon_url || "",
      ip_address: s.ip_address || "", port: s.port || "", protocol: s.protocol || "https",
      status: s.status, server_type: s.server_type, os: s.os || "", notes: s.notes || "",
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.url) { toast.error("Nome e URL são obrigatórios"); return; }
    const parsed = parseUrl(form.url, form.protocol || "http");
    const payload = {
      ...form,
      url: parsed?.normalizedUrl || normalizeUrl(form.url, form.protocol || "http"),
      protocol: parsed?.protocol || form.protocol,
      port: parsed?.port || form.port,
      ip_address: parsed?.ip_address || form.ip_address,
      user_id: user!.id,
    };
    if (editing) {
      const { error } = await supabase.from("admin_servers").update(payload).eq("id", editing.id);
      if (error) { toast.error(error.message); return; }
      toast.success("Servidor atualizado");
    } else {
      const { error } = await supabase.from("admin_servers").insert(payload as any);
      if (error) { toast.error(error.message); return; }
      toast.success("Servidor adicionado");
    }
    qc.invalidateQueries({ queryKey: ["admin-servers"] });
    setFormOpen(false);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("admin_servers").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Servidor removido");
    qc.invalidateQueries({ queryKey: ["admin-servers"] });
  };

  const toggleFavorite = async (s: ServerApp) => {
    await supabase.from("admin_servers").update({ is_favorite: !s.is_favorite }).eq("id", s.id);
    qc.invalidateQueries({ queryKey: ["admin-servers"] });
  };

  const checkAllServers = async () => {
    if (servers.length === 0) return;
    setChecking(true);
    try {
      const urls = servers.map(s => ({
        id: s.id,
        url: parseUrl(s.url, s.protocol || "http")?.normalizedUrl || normalizeUrl(s.url, s.protocol || "http"),
      }));
      const { data, error } = await supabase.functions.invoke("check-server-status", {
        body: { urls },
      });
      if (error) { toast.error("Erro ao verificar servidores"); setChecking(false); return; }
      const now = new Date().toISOString();
      let onlineCount = 0;
      let offlineCount = 0;
      let localCount = 0;
      for (const r of data.results) {
        await supabase.from("admin_servers").update({ status: r.status, last_checked_at: now }).eq("id", r.id);
        if (r.status === "online") onlineCount++;
        else if (r.status === "local_unreachable") localCount++;
        else offlineCount++;
      }
      qc.invalidateQueries({ queryKey: ["admin-servers"] });
      const parts = [`${onlineCount} online`, `${offlineCount} offline`];
      if (localCount > 0) parts.push(`${localCount} rede local`);
      toast.success(`Verificação concluída: ${parts.join(", ")}`);
    } catch {
      toast.error("Erro na verificação");
    }
    setChecking(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Servidores Domésticos
        </h2>
        <div className="flex items-center gap-2">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {Object.entries(TYPE_CONFIG).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={checkAllServers} disabled={checking || servers.length === 0}>
            {checking ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1.5 h-4 w-4" />}
            Verificar Todos
          </Button>
          <Button size="sm" onClick={openNew}><Plus className="mr-1.5 h-4 w-4" />Adicionar</Button>
        </div>
      </div>

      <div className="grid gap-3">
        {filtered.map((s) => {
          const st = STATUS_CONFIG[s.status] || STATUS_CONFIG.unknown;
          const tp = TYPE_CONFIG[s.server_type] || TYPE_CONFIG.other;
          const StatusIcon = st.icon;
          const TypeIcon = tp.icon;
          return (
            <div key={s.id} className="group rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm p-4 transition-all hover:border-primary/30">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  {s.icon_url ? <img src={s.icon_url} className="h-7 w-7 rounded" alt="" /> : <TypeIcon className="h-6 w-6" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-foreground">{s.name}</h3>
                    <Badge variant="outline" className={`text-[10px] ${st.color}`}>
                      <StatusIcon className="h-3 w-3 mr-1" />{st.label}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">{tp.label}</Badge>
                  </div>
                  {s.description && <p className="text-xs text-muted-foreground mt-1">{s.description}</p>}
                  <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground flex-wrap">
                    {s.ip_address && <span>IP: {s.ip_address}{s.port && `:${s.port}`}</span>}
                    {s.os && <span>OS: {s.os}</span>}
                    {s.protocol && <span>{s.protocol.toUpperCase()}</span>}
                  </div>
                  {(s.cpu_usage != null || s.memory_usage != null || s.disk_usage != null) && (
                    <div className="flex gap-3 mt-2">
                      {s.cpu_usage != null && (
                        <div className="text-[10px]">
                          <span className="text-muted-foreground">CPU:</span> <span className="font-medium">{s.cpu_usage}%</span>
                        </div>
                      )}
                      {s.memory_usage != null && (
                        <div className="text-[10px]">
                          <span className="text-muted-foreground">RAM:</span> <span className="font-medium">{s.memory_usage}%</span>
                        </div>
                      )}
                      {s.disk_usage != null && (
                        <div className="text-[10px]">
                          <span className="text-muted-foreground">Disco:</span> <span className="font-medium">{s.disk_usage}%</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => toggleFavorite(s)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-yellow-500 transition-colors">
                    {s.is_favorite ? <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" /> : <StarOff className="h-4 w-4" />}
                  </button>
                  <button onClick={() => window.open(parseUrl(s.url, s.protocol || "http")?.normalizedUrl || normalizeUrl(s.url, s.protocol || "http"), "_blank")} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground transition-colors">
                    <ExternalLink className="h-4 w-4" />
                  </button>
                  <button onClick={() => openEdit(s)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground transition-colors">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => handleDelete(s.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive transition-colors">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <button onClick={openNew} className="w-full rounded-2xl border-2 border-dashed border-border/50 p-8 text-center hover:border-primary/40 hover:bg-primary/5 transition-colors">
          <Server className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Adicionar primeiro servidor</p>
        </button>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Servidor" : "Novo Servidor"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Nome *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            <Input placeholder="URL de acesso * (preenche IP, porta e protocolo automaticamente)" value={form.url} onChange={e => handleUrlChange(e.target.value)} />
            <Input placeholder="Descrição" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Endereço IP" value={form.ip_address} onChange={e => setForm(f => ({ ...f, ip_address: e.target.value }))} />
              <Input placeholder="Porta" value={form.port} onChange={e => setForm(f => ({ ...f, port: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={form.protocol} onValueChange={v => setForm(f => ({ ...f, protocol: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="https">HTTPS</SelectItem>
                  <SelectItem value="http">HTTP</SelectItem>
                  <SelectItem value="ssh">SSH</SelectItem>
                  <SelectItem value="ftp">FTP</SelectItem>
                </SelectContent>
              </Select>
              <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Select value={form.server_type} onValueChange={v => setForm(f => ({ ...f, server_type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_CONFIG).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input placeholder="Sistema Operacional (ex: Ubuntu 22.04)" value={form.os} onChange={e => setForm(f => ({ ...f, os: e.target.value }))} />
            <Input placeholder="URL do ícone" value={form.icon_url} onChange={e => setForm(f => ({ ...f, icon_url: e.target.value }))} />
            <Textarea placeholder="Notas e observações" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={3} />
            <Button onClick={handleSave} className="w-full">{editing ? "Salvar" : "Adicionar"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
