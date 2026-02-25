import { useState } from "react";
import { Plus, Pencil, Trash2, GripVertical, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Category } from "@/hooks/useServices";

interface CategoriesSectionProps {
  categories: Category[];
}

export function CategoriesSection({ categories }: CategoriesSectionProps) {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const openNew = () => {
    setEditing(null);
    setName("");
    setSlug("");
    setFormOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Nome é obrigatório");
      return;
    }
    const slugVal = slug.trim() || name.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

    if (editing) {
      const { error } = await supabase
        .from("categories")
        .update({ name: name.trim(), slug: slugVal })
        .eq("id", editing.id);
      if (error) {
        toast.error("Erro: " + error.message);
        return;
      }
      toast.success("Categoria atualizada!");
    } else {
      const maxOrder = categories.length > 0 ? Math.max(...categories.map((c) => c.display_order)) + 1 : 0;
      const { error } = await supabase
        .from("categories")
        .insert({ name: name.trim(), slug: slugVal, display_order: maxOrder });
      if (error) {
        toast.error("Erro: " + error.message);
        return;
      }
      toast.success("Categoria criada!");
    }
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    setFormOpen(false);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const { error } = await supabase.from("categories").delete().eq("id", deleting.id);
    if (error) {
      toast.error("Erro: " + error.message);
      return;
    }
    toast.success("Categoria excluída!");
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    setDeleteOpen(false);
    setDeleting(null);
  };

  const moveCategory = async (index: number, direction: "up" | "down") => {
    const sorted = [...categories].sort((a, b) => a.display_order - b.display_order);
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= sorted.length) return;

    const a = sorted[index];
    const b = sorted[swapIndex];

    await Promise.all([
      supabase.from("categories").update({ display_order: b.display_order }).eq("id", a.id),
      supabase.from("categories").update({ display_order: a.display_order }).eq("id", b.id),
    ]);
    queryClient.invalidateQueries({ queryKey: ["categories"] });
  };

  const sorted = [...categories].sort((a, b) => a.display_order - b.display_order);

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-card-foreground">Categorias</h2>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="mr-1.5 h-4 w-4" />
          Nova Categoria
        </Button>
      </div>
      <div className="divide-y divide-border">
        {sorted.length === 0 && (
          <p className="p-6 text-center text-muted-foreground">Nenhuma categoria cadastrada.</p>
        )}
        {sorted.map((cat, i) => (
          <div key={cat.id} className="flex items-center gap-3 p-4 hover:bg-muted/40 transition-colors">
            <div className="flex flex-col gap-0.5">
              <button
                onClick={() => moveCategory(i, "up")}
                disabled={i === 0}
                className="text-muted-foreground hover:text-foreground disabled:opacity-30 p-0.5"
              >
                <GripVertical className="h-3 w-3 rotate-180" />
              </button>
              <button
                onClick={() => moveCategory(i, "down")}
                disabled={i === sorted.length - 1}
                className="text-muted-foreground hover:text-foreground disabled:opacity-30 p-0.5"
              >
                <GripVertical className="h-3 w-3" />
              </button>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-card-foreground">{cat.name}</p>
              <p className="text-sm text-muted-foreground">{cat.slug}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(cat)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => { setDeleting(cat); setDeleteOpen(true); }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Categoria" : "Nova Categoria"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium text-foreground">Nome</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Pesquisa & IA" />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Slug</label>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="pesquisa-ia (gerado automaticamente)" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir Categoria</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Tem certeza que deseja excluir a categoria <strong>{deleting?.name}</strong>?
            Serviços nesta categoria ficarão sem categoria.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDelete}>Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
