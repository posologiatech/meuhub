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
  Plus, Trash2, Pencil, CheckCircle2, Clock, Rocket,
} from "lucide-react";
import { toast } from "sonner";

interface SystemUpdate {
  id: string;
  title: string;
  description: string;
  status: string;
  released_at: string | null;
  created_at: string;
  display_order: number;
  user_id: string;
}

export function PipelineSection() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SystemUpdate | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<string>("planned");
  const [releasedAt, setReleasedAt] = useState("");
  const [activeView, setActiveView] = useState<"done" | "planned">("planned");

  const { data: updates = [], isLoading } = useQuery({
    queryKey: ["system_updates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_updates")
        .select("*")
        .order("released_at", { ascending: false });
      if (error) throw error;
      return data as SystemUpdate[];
    },
  });

  const doneUpdates = updates.filter((u) => u.status === "done");
  const plannedUpdates = updates.filter((u) => u.status === "planned");

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setStatus(activeView === "done" ? "done" : "planned");
    setReleasedAt(activeView === "done" ? new Date().toISOString().slice(0, 16) : "");
    setFormOpen(true);
  };

  const openEdit = (u: SystemUpdate) => {
    setEditing(u);
    setTitle(u.title);
    setDescription(u.description);
    setStatus(u.status);
    setReleasedAt(u.released_at ? u.released_at.slice(0, 16) : "");
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!title.trim()) { toast.error("Título é obrigatório"); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const payload = {
      title,
      description,
      status,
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
      const { error } = await supabase.from("system_updates").insert(payload);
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
      .update({ status: "done", released_at: new Date().toISOString() })
      .eq("id", u.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Marcada como concluída!");
    queryClient.invalidateQueries({ queryKey: ["system_updates"] });
  };

  const filtered = activeView === "done" ? doneUpdates : plannedUpdates;

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <Button
          variant={activeView === "planned" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveView("planned")}
        >
          <Clock className="mr-1.5 h-4 w-4" />
          Planejadas ({plannedUpdates.length})
        </Button>
        <Button
          variant={activeView === "done" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveView("done")}
        >
          <CheckCircle2 className="mr-1.5 h-4 w-4" />
          Changelog ({doneUpdates.length})
        </Button>
        <Button size="sm" className="ml-auto" onClick={openNew}>
          <Plus className="mr-1.5 h-4 w-4" />
          {activeView === "planned" ? "Nova ideia" : "Registrar atualização"}
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center text-muted-foreground py-8">Carregando...</div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          {activeView === "planned"
            ? "Nenhuma atualização planejada. Adicione ideias para o futuro!"
            : "Nenhuma atualização registrada ainda."}
        </Card>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />

          <div className="space-y-4">
            {filtered.map((u) => (
              <div key={u.id} className="relative pl-12">
                {/* Timeline dot */}
                <div className={`absolute left-3.5 top-4 h-3 w-3 rounded-full border-2 ${
                  u.status === "done"
                    ? "bg-primary border-primary"
                    : "bg-background border-muted-foreground"
                }`} />

                <Card className="p-4 transition-all hover:border-primary/30">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-foreground">{u.title}</h3>
                        <Badge variant={u.status === "done" ? "default" : "secondary"} className="text-[10px]">
                          {u.status === "done" ? "Concluído" : "Planejado"}
                        </Badge>
                      </div>
                      {u.description && (
                        <p className="text-sm text-muted-foreground mt-1">{u.description}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-2">
                        {u.status === "done" && u.released_at
                          ? `Lançado em ${new Date(u.released_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}`
                          : `Criado em ${new Date(u.created_at).toLocaleDateString("pt-BR")}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {u.status === "planned" && (
                        <button
                          onClick={() => markDone(u)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                          title="Marcar como concluída"
                        >
                          <Rocket className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => openEdit(u)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteUpdate(u.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              </div>
            ))}
          </div>
        </div>
      )}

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
            <div className="grid grid-cols-2 gap-4">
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
