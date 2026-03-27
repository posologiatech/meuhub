import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Plus, Trash2, CheckCircle2, Clock, Sparkles, Loader2,
} from "lucide-react";
import { toast } from "sonner";

interface SystemUpdate {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  released_at: string | null;
  created_at: string;
  display_order: number;
  user_id: string;
  auto_generated: boolean;
  last_batch_at: string | null;
}

const priorityConfig: Record<string, { label: string; color: string }> = {
  high: { label: "Alta", color: "bg-red-500 text-white" },
  medium: { label: "Média", color: "bg-amber-500 text-white" },
  low: { label: "Baixa", color: "bg-blue-500 text-white" },
};

export function PipelineSection() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SystemUpdate | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<string>("planned");
  const [priority, setPriority] = useState<string>("medium");
  const [releasedAt, setReleasedAt] = useState("");
  const [activeView, setActiveView] = useState<"done" | "planned">("planned");
  const [generating, setGenerating] = useState(false);

  const { data: updates = [], isLoading } = useQuery({
    queryKey: ["system_updates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_updates")
        .select("*")
        .order("released_at", { ascending: false });
      if (error) throw error;
      return data as unknown as SystemUpdate[];
    },
  });

  const doneUpdates = updates.filter((u) => u.status === "done");
  const plannedUpdates = updates.filter((u) => u.status === "planned");

  // Check if we should auto-generate (last batch > 30 days ago or no planned items)
  const shouldShowGenerate = (() => {
    if (plannedUpdates.length === 0) return true;
    const lastBatch = updates.find((u) => u.last_batch_at);
    if (!lastBatch?.last_batch_at) return true;
    const daysSince = (Date.now() - new Date(lastBatch.last_batch_at).getTime()) / (1000 * 60 * 60 * 24);
    return daysSince >= 30;
  })();

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setStatus(activeView === "done" ? "done" : "planned");
    setPriority("medium");
    setReleasedAt(activeView === "done" ? new Date().toISOString().slice(0, 16) : "");
    setFormOpen(true);
  };

  const openEdit = (u: SystemUpdate) => {
    setEditing(u);
    setTitle(u.title);
    setDescription(u.description);
    setStatus(u.status);
    setPriority(u.priority || "medium");
    setReleasedAt(u.released_at ? u.released_at.slice(0, 16) : "");
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!title.trim()) { toast.error("Título é obrigatório"); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const payload: Record<string, unknown> = {
      title,
      description,
      status,
      priority,
      released_at: status === "done" && releasedAt ? new Date(releasedAt).toISOString() : null,
      user_id: user.id,
    };

    if (editing) {
      const { error } = await supabase
        .from("system_updates")
        .update(payload)
        .eq("id", editing.id);
      if (error) { toast.error(error.message); return; }
      toast.success("Atualização editada");
    } else {
      const { error } = await supabase.from("system_updates").insert(payload as any);
      if (error) { toast.error(error.message); return; }
      toast.success("Atualização registrada");
    }
    queryClient.invalidateQueries({ queryKey: ["system_updates"] });
    setFormOpen(false);
  };

  const deleteUpdate = async (id: string) => {
    const { error } = await supabase.from("system_updates").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Removida");
    queryClient.invalidateQueries({ queryKey: ["system_updates"] });
  };

  const markDone = async (u: SystemUpdate) => {
    const { error } = await supabase
      .from("system_updates")
      .update({ status: "done", released_at: new Date().toISOString() } as any)
      .eq("id", u.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Marcada como concluída e adicionada ao changelog!");
    queryClient.invalidateQueries({ queryKey: ["system_updates"] });
  };

  const generateRoadmap = async () => {
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-roadmap", {
        body: {
          existingUpdates: updates.map((u) => ({ title: u.title, status: u.status })),
        },
      });
      if (error) throw error;
      toast.success(`${data?.count || 0} novas atualizações geradas no roadmap!`);
      queryClient.invalidateQueries({ queryKey: ["system_updates"] });
    } catch (err: any) {
      toast.error("Erro ao gerar roadmap: " + (err.message || "Tente novamente"));
    } finally {
      setGenerating(false);
    }
  };

  const filtered = activeView === "done" ? doneUpdates : plannedUpdates;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Pipeline de Atualizações
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Histórico de funcionalidades e planejamento futuro do sistema.
          </p>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="mr-1.5 h-4 w-4" />
          Nova Entrada
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <Button
          variant={activeView === "done" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveView("done")}
        >
          <CheckCircle2 className="mr-1.5 h-4 w-4" />
          Changelog ({doneUpdates.length})
        </Button>
        <Button
          variant={activeView === "planned" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveView("planned")}
        >
          <Clock className="mr-1.5 h-4 w-4" />
          Roadmap ({plannedUpdates.length})
        </Button>
      </div>

      {/* Auto-generate banner */}
      {activeView === "planned" && shouldShowGenerate && (
        <Card className="p-4 border-dashed border-primary/30 bg-primary/5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                {plannedUpdates.length === 0
                  ? "Nenhum item no roadmap. Gere sugestões com IA!"
                  : "Já se passaram 30 dias. Hora de novas sugestões!"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                A IA irá propor 7-8 atualizações relevantes para o sistema.
              </p>
            </div>
            <Button size="sm" onClick={generateRoadmap} disabled={generating}>
              {generating ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 h-4 w-4" />
              )}
              {generating ? "Gerando..." : "Gerar Roadmap"}
            </Button>
          </div>
        </Card>
      )}

      {/* List */}
      {isLoading ? (
        <div className="text-center text-muted-foreground py-8">Carregando...</div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          {activeView === "planned"
            ? "Nenhuma atualização planejada. Adicione ideias ou gere com IA!"
            : "Nenhuma atualização registrada ainda."}
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((u) => (
            <Card
              key={u.id}
              className="p-4 transition-all hover:shadow-md border-l-4"
              style={{
                borderLeftColor:
                  u.priority === "high"
                    ? "hsl(0 84% 60%)"
                    : u.priority === "medium"
                    ? "hsl(38 92% 50%)"
                    : "hsl(217 91% 60%)",
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Sparkles className="h-4 w-4 text-primary shrink-0" />
                    <h3 className="font-semibold text-foreground">{u.title}</h3>
                    {u.priority && priorityConfig[u.priority] && (
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${priorityConfig[u.priority].color}`}
                      >
                        {priorityConfig[u.priority].label}
                      </span>
                    )}
                  </div>
                  {u.description && (
                    <p className="text-sm text-muted-foreground mt-1.5 ml-6">
                      {u.description}
                    </p>
                  )}
                  {u.status === "done" && u.released_at && (
                    <p className="text-[10px] text-muted-foreground mt-2 ml-6">
                      Lançado em{" "}
                      {new Date(u.released_at).toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {u.status === "planned" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => markDone(u)}
                      className="text-xs gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Concluir
                    </Button>
                  )}
                  <button
                    onClick={() => deleteUpdate(u.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar" : "Nova"} Atualização</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium text-foreground">Título *</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Sistema de Pipeline" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Descrição</label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descreva a funcionalidade..." rows={4} className="mt-1" />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-foreground">Status</label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="done">Concluído</SelectItem>
                    <SelectItem value="planned">Planejado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Prioridade</label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">Alta</SelectItem>
                    <SelectItem value="medium">Média</SelectItem>
                    <SelectItem value="low">Baixa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {status === "done" && (
                <div>
                  <label className="text-sm font-medium text-foreground">Data de lançamento</label>
                  <Input type="datetime-local" value={releasedAt} onChange={(e) => setReleasedAt(e.target.value)} className="mt-1" />
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave}>{editing ? "Salvar" : "Criar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
