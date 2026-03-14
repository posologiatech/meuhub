import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Plus, Trash2, Pencil, Sparkles, Archive, ArchiveRestore, Loader2, ChevronDown, ChevronUp,
} from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Idea {
  id: string;
  title: string;
  content: string;
  tags: string[];
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

interface IdeaConnection {
  id: string;
  idea_ids: string[];
  insights: string;
  methodology_paths: string;
  created_at: string;
}

export function IdeasSection() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Idea | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [connecting, setConnecting] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [expandedConnection, setExpandedConnection] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"ideas" | "connections">("ideas");

  const { data: ideas = [], isLoading: loadingIdeas } = useQuery({
    queryKey: ["ideas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ideas")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Idea[];
    },
  });

  const { data: connections = [], isLoading: loadingConnections } = useQuery({
    queryKey: ["idea_connections"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("idea_connections")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as IdeaConnection[];
    },
  });

  const filteredIdeas = ideas.filter((i) => (showArchived ? i.is_archived : !i.is_archived));

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setContent("");
    setTagsInput("");
    setFormOpen(true);
  };

  const openEdit = (idea: Idea) => {
    setEditing(idea);
    setTitle(idea.title);
    setContent(idea.content);
    setTagsInput(idea.tags.join(", "));
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!title.trim()) { toast.error("Título é obrigatório"); return; }

    const tags = tagsInput.split(",").map((t) => t.trim()).filter(Boolean);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (editing) {
      const { error } = await supabase
        .from("ideas")
        .update({ title, content, tags })
        .eq("id", editing.id);
      if (error) { toast.error(error.message); return; }
      toast.success("Ideia atualizada");
    } else {
      const { error } = await supabase
        .from("ideas")
        .insert({ title, content, tags, user_id: user.id });
      if (error) { toast.error(error.message); return; }
      toast.success("Ideia criada");
    }

    queryClient.invalidateQueries({ queryKey: ["ideas"] });
    setFormOpen(false);
  };

  const toggleArchive = async (idea: Idea) => {
    const { error } = await supabase
      .from("ideas")
      .update({ is_archived: !idea.is_archived })
      .eq("id", idea.id);
    if (error) { toast.error(error.message); return; }
    toast.success(idea.is_archived ? "Ideia restaurada" : "Ideia arquivada");
    queryClient.invalidateQueries({ queryKey: ["ideas"] });
  };

  const deleteIdea = async (id: string) => {
    const { error } = await supabase.from("ideas").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Ideia excluída");
    setSelected((prev) => { const n = new Set(prev); n.delete(id); return n; });
    queryClient.invalidateQueries({ queryKey: ["ideas"] });
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const selectAll = () => {
    if (selected.size === filteredIdeas.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filteredIdeas.map((i) => i.id)));
    }
  };

  const connectIdeas = async () => {
    const ids = selected.size > 0 ? Array.from(selected) : null;
    const activeCount = ideas.filter((i) => !i.is_archived).length;

    if (ids && ids.length < 2) {
      toast.error("Selecione pelo menos 2 ideias para conectar");
      return;
    }
    if (!ids && activeCount < 2) {
      toast.error("Você precisa de pelo menos 2 ideias ativas para conectar");
      return;
    }

    setConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke("connect-ideas", {
        body: ids ? { idea_ids: ids } : {},
      });

      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }

      toast.success("Conexões geradas com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["idea_connections"] });
      setActiveView("connections");
      setSelected(new Set());
    } catch (e: any) {
      toast.error(e.message || "Erro ao conectar ideias");
    } finally {
      setConnecting(false);
    }
  };

  const deleteConnection = async (id: string) => {
    const { error } = await supabase.from("idea_connections").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Conexão excluída");
    queryClient.invalidateQueries({ queryKey: ["idea_connections"] });
  };

  const getIdeaTitles = (ideaIds: string[]) =>
    ideaIds.map((id) => ideas.find((i) => i.id === id)?.title || "?").join(", ");

  return (
    <div className="space-y-6">
      {/* Tab toggle */}
      <div className="flex gap-2">
        <Button
          variant={activeView === "ideas" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveView("ideas")}
        >
          Ideias ({ideas.filter((i) => !i.is_archived).length})
        </Button>
        <Button
          variant={activeView === "connections" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveView("connections")}
        >
          Conexões ({connections.length})
        </Button>
      </div>

      {activeView === "ideas" && (
        <div className="space-y-4">
          {/* Actions bar */}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={openNew}>
              <Plus className="mr-1.5 h-4 w-4" /> Nova Ideia
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={connectIdeas}
              disabled={connecting}
            >
              {connecting ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 h-4 w-4" />
              )}
              {selected.size > 0
                ? `Conectar ${selected.size} selecionadas`
                : "Conectar todas"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowArchived(!showArchived)}
            >
              {showArchived ? <ArchiveRestore className="mr-1.5 h-4 w-4" /> : <Archive className="mr-1.5 h-4 w-4" />}
              {showArchived ? "Ver ativas" : "Ver arquivadas"}
            </Button>
            {filteredIdeas.length > 0 && (
              <Button size="sm" variant="ghost" onClick={selectAll}>
                {selected.size === filteredIdeas.length ? "Desmarcar tudo" : "Selecionar tudo"}
              </Button>
            )}
          </div>

          {loadingIdeas ? (
            <div className="text-center text-muted-foreground py-8">Carregando...</div>
          ) : filteredIdeas.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              {showArchived
                ? "Nenhuma ideia arquivada."
                : "Nenhuma ideia cadastrada. Clique em 'Nova Ideia' para começar!"}
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredIdeas.map((idea) => (
                <Card
                  key={idea.id}
                  className={`p-4 transition-all ${selected.has(idea.id) ? "ring-2 ring-primary border-primary" : ""}`}
                >
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={selected.has(idea.id)}
                      onCheckedChange={() => toggleSelect(idea.id)}
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-foreground truncate">{idea.title}</h3>
                      {idea.content && (
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                          {idea.content}
                        </p>
                      )}
                      {idea.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {idea.tags.map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-[10px]">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-2">
                        {new Date(idea.created_at).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEdit(idea)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => toggleArchive(idea)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
                        title={idea.is_archived ? "Restaurar" : "Arquivar"}
                      >
                        {idea.is_archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                      </button>
                      <button
                        onClick={() => deleteIdea(idea.id)}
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
        </div>
      )}

      {activeView === "connections" && (
        <div className="space-y-4">
          {loadingConnections ? (
            <div className="text-center text-muted-foreground py-8">Carregando...</div>
          ) : connections.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              Nenhuma conexão gerada ainda. Selecione ideias e clique em "Conectar".
            </Card>
          ) : (
            connections.map((conn) => (
              <Card key={conn.id} className="overflow-hidden">
                <button
                  onClick={() => setExpandedConnection(expandedConnection === conn.id ? null : conn.id)}
                  className="w-full flex items-center justify-between p-4 text-left hover:bg-muted/30 transition-colors"
                >
                  <div>
                    <p className="font-semibold text-foreground text-sm">
                      Conexão de {conn.idea_ids.length} ideias
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {new Date(conn.created_at).toLocaleDateString("pt-BR", {
                        day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
                      })}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 truncate max-w-md">
                      {getIdeaTitles(conn.idea_ids)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteConnection(conn.id); }}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    {expandedConnection === conn.id ? (
                      <ChevronUp className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </button>
                {expandedConnection === conn.id && (
                  <div className="border-t border-border/50 p-4 prose prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {conn.insights + "\n\n" + conn.methodology_paths}
                    </ReactMarkdown>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Ideia" : "Nova Ideia"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium text-foreground">Título *</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Integrar IA com análise de dados clínicos"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Conteúdo</label>
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Descreva sua ideia, insight ou observação..."
                rows={5}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Tags</label>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Ex: IA, saúde, inovação (separadas por vírgula)"
                className="mt-1"
              />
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
