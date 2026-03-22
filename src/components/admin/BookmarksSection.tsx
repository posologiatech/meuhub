import { useState, useMemo } from "react";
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
  Plus, Star, Pencil, Trash2, ExternalLink, Search, Folder, FolderPlus,
  Pin, PinOff, Globe, Tag, X, Bookmark,
} from "lucide-react";

interface BookmarkCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  display_order: number;
}

interface BookmarkItem {
  id: string;
  name: string;
  url: string;
  description: string;
  icon_url: string;
  tags: string[];
  is_pinned: boolean;
  visit_count: number;
  category_id: string | null;
  created_at: string;
}

export function BookmarksSection() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BookmarkItem | null>(null);
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [catForm, setCatForm] = useState({ name: "", color: "#6366f1" });
  const [form, setForm] = useState({ name: "", url: "", description: "", icon_url: "", tags: "", category_id: "", is_pinned: false });

  const { data: categories = [] } = useQuery({
    queryKey: ["bookmark-categories"],
    queryFn: async () => {
      const { data } = await supabase.from("bookmark_categories").select("*").order("display_order");
      return (data || []) as BookmarkCategory[];
    },
    enabled: !!user,
  });

  const { data: bookmarks = [] } = useQuery({
    queryKey: ["admin-bookmarks"],
    queryFn: async () => {
      const { data } = await supabase.from("admin_bookmarks").select("*").order("is_pinned", { ascending: false }).order("visit_count", { ascending: false });
      return (data || []) as BookmarkItem[];
    },
    enabled: !!user,
  });

  const allTags = useMemo(() => {
    const set = new Set<string>();
    bookmarks.forEach(b => b.tags?.forEach(t => set.add(t)));
    return Array.from(set).sort();
  }, [bookmarks]);

  const filtered = useMemo(() => {
    return bookmarks.filter(b => {
      if (search && !b.name.toLowerCase().includes(search.toLowerCase()) && !b.url.toLowerCase().includes(search.toLowerCase()) && !b.description?.toLowerCase().includes(search.toLowerCase())) return false;
      if (catFilter !== "all" && catFilter !== "uncategorized" && b.category_id !== catFilter) return false;
      if (catFilter === "uncategorized" && b.category_id) return false;
      if (tagFilter && !b.tags?.includes(tagFilter)) return false;
      return true;
    });
  }, [bookmarks, search, catFilter, tagFilter]);

  const openNew = () => {
    setEditing(null);
    setForm({ name: "", url: "", description: "", icon_url: "", tags: "", category_id: "", is_pinned: false });
    setFormOpen(true);
  };

  const openEdit = (b: BookmarkItem) => {
    setEditing(b);
    setForm({
      name: b.name, url: b.url, description: b.description || "", icon_url: b.icon_url || "",
      tags: b.tags?.join(", ") || "", category_id: b.category_id || "", is_pinned: b.is_pinned,
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.url) { toast.error("Nome e URL são obrigatórios"); return; }
    const tags = form.tags.split(",").map(t => t.trim()).filter(Boolean);
    const payload = {
      name: form.name, url: form.url, description: form.description, icon_url: form.icon_url,
      tags, category_id: form.category_id || null, is_pinned: form.is_pinned, user_id: user!.id,
    };
    if (editing) {
      const { error } = await supabase.from("admin_bookmarks").update(payload).eq("id", editing.id);
      if (error) { toast.error(error.message); return; }
      toast.success("Favorito atualizado");
    } else {
      const { error } = await supabase.from("admin_bookmarks").insert(payload as any);
      if (error) { toast.error(error.message); return; }
      toast.success("Favorito adicionado");
    }
    qc.invalidateQueries({ queryKey: ["admin-bookmarks"] });
    setFormOpen(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("admin_bookmarks").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin-bookmarks"] });
    toast.success("Favorito removido");
  };

  const togglePin = async (b: BookmarkItem) => {
    await supabase.from("admin_bookmarks").update({ is_pinned: !b.is_pinned }).eq("id", b.id);
    qc.invalidateQueries({ queryKey: ["admin-bookmarks"] });
  };

  const trackVisit = async (b: BookmarkItem) => {
    await supabase.from("admin_bookmarks").update({ visit_count: (b.visit_count || 0) + 1, last_visited_at: new Date().toISOString() }).eq("id", b.id);
    qc.invalidateQueries({ queryKey: ["admin-bookmarks"] });
    window.open(b.url, "_blank");
  };

  const saveCat = async () => {
    if (!catForm.name) return;
    const { error } = await supabase.from("bookmark_categories").insert({ name: catForm.name, color: catForm.color, user_id: user!.id } as any);
    if (error) { toast.error(error.message); return; }
    toast.success("Categoria criada");
    qc.invalidateQueries({ queryKey: ["bookmark-categories"] });
    setCatFormOpen(false);
    setCatForm({ name: "", color: "#6366f1" });
  };

  const deleteCat = async (id: string) => {
    await supabase.from("bookmark_categories").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["bookmark-categories"] });
    toast.success("Categoria removida");
  };

  const getFavicon = (url: string) => {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
    } catch { return ""; }
  };

  const getCatName = (id: string | null) => categories.find(c => c.id === id)?.name || "Sem categoria";

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar favoritos..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9" />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-[160px] h-9 text-xs">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="uncategorized">Sem categoria</SelectItem>
            {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {allTags.length > 0 && (
          <Select value={tagFilter || "all"} onValueChange={v => setTagFilter(v === "all" ? "" : v)}>
            <SelectTrigger className="w-[130px] h-9 text-xs">
              <SelectValue placeholder="Tag" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas tags</SelectItem>
              {allTags.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Button size="sm" variant="outline" onClick={() => setCatFormOpen(true)} className="h-9">
          <FolderPlus className="mr-1.5 h-4 w-4" />Categoria
        </Button>
        <Button size="sm" onClick={openNew} className="h-9">
          <Plus className="mr-1.5 h-4 w-4" />Favorito
        </Button>
      </div>

      {/* Category chips */}
      {categories.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {categories.map(c => (
            <div key={c.id} className="group flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs cursor-pointer hover:bg-muted transition-colors" onClick={() => setCatFilter(catFilter === c.id ? "all" : c.id)}>
              <div className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
              <span className={catFilter === c.id ? "font-semibold text-foreground" : "text-muted-foreground"}>{c.name}</span>
              <button onClick={e => { e.stopPropagation(); deleteCat(c.id); }} className="opacity-0 group-hover:opacity-100 text-destructive">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Bookmarks Grid */}
      <div className="grid gap-2">
        {filtered.map(b => (
          <div key={b.id} className={`group rounded-xl border transition-all hover:border-primary/30 p-3 ${b.is_pinned ? "border-primary/20 bg-primary/5" : "border-border/50 bg-card/50"}`}>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                {b.icon_url ? (
                  <img src={b.icon_url} className="h-5 w-5 rounded" alt="" onError={(e) => { (e.target as HTMLImageElement).src = getFavicon(b.url); }} />
                ) : (
                  <img src={getFavicon(b.url)} className="h-5 w-5" alt="" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-medium text-sm text-foreground truncate">{b.name}</h3>
                  {b.is_pinned && <Pin className="h-3 w-3 text-primary shrink-0" />}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">{b.url.replace(/https?:\/\//, "").replace(/\/$/, "")}</span>
                  {b.category_id && (
                    <Badge variant="outline" className="text-[9px] h-4 px-1.5">{getCatName(b.category_id)}</Badge>
                  )}
                </div>
                {b.tags?.length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {b.tags.map(t => (
                      <span key={t} className="inline-flex items-center gap-0.5 text-[9px] text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                        <Tag className="h-2 w-2" />{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => togglePin(b)} className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:text-primary transition-colors">
                  {b.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                </button>
                <button onClick={() => trackVisit(b)} className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:text-foreground transition-colors">
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => openEdit(b)} className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:text-foreground transition-colors">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => handleDelete(b.id)} className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:text-destructive transition-colors">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {b.visit_count > 0 && (
                <span className="text-[10px] text-muted-foreground/60 shrink-0">{b.visit_count}×</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <button onClick={openNew} className="w-full rounded-2xl border-2 border-dashed border-border/50 p-8 text-center hover:border-primary/40 hover:bg-primary/5 transition-colors">
          <Bookmark className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Adicionar primeiro favorito</p>
        </button>
      )}

      {/* Bookmark Form */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Favorito" : "Novo Favorito"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Nome *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            <Input placeholder="URL *" value={form.url} onChange={e => setForm(f => ({ ...f, url: e.target.value }))} />
            <Input placeholder="Descrição" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            <Select value={form.category_id || "none"} onValueChange={v => setForm(f => ({ ...f, category_id: v === "none" ? "" : v }))}>
              <SelectTrigger><SelectValue placeholder="Categoria" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem categoria</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Tags (separadas por vírgula)" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
            <Input placeholder="URL do ícone (opcional)" value={form.icon_url} onChange={e => setForm(f => ({ ...f, icon_url: e.target.value }))} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_pinned} onChange={e => setForm(f => ({ ...f, is_pinned: e.target.checked }))} className="rounded" />
              Fixar no topo
            </label>
            <Button onClick={handleSave} className="w-full">{editing ? "Salvar" : "Adicionar"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Category Form */}
      <Dialog open={catFormOpen} onOpenChange={setCatFormOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Nova Categoria</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Nome da categoria" value={catForm.name} onChange={e => setCatForm(f => ({ ...f, name: e.target.value }))} />
            <div className="flex items-center gap-2">
              <label className="text-sm text-muted-foreground">Cor:</label>
              <input type="color" value={catForm.color} onChange={e => setCatForm(f => ({ ...f, color: e.target.value }))} className="h-8 w-8 rounded cursor-pointer" />
            </div>
            <Button onClick={saveCat} className="w-full">Criar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
