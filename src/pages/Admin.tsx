import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { LayoutDashboard, LogOut, Home, KeyRound, Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useServices, useCategories, useSiteSettings, type Service } from "@/hooks/useServices";
import { getIcon } from "@/lib/icons";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ServiceFormDialog } from "@/components/admin/ServiceFormDialog";
import { DeleteConfirmDialog } from "@/components/admin/DeleteConfirmDialog";
import { AnalyticsSection } from "@/components/admin/AnalyticsSection";
import { CategoriesSection } from "@/components/admin/CategoriesSection";
import { ContentEditorSection } from "@/components/admin/ContentEditorSection";
import { ThemeEditorSection } from "@/components/admin/ThemeEditorSection";
import { ApiKeysSection } from "@/components/admin/ApiKeysSection";
import { OnboardingOverlay } from "@/components/admin/OnboardingOverlay";

export default function Admin() {
  const { user, isAdmin, loading, adminChecked, signOut } = useAuth();
  const navigate = useNavigate();
  const { data: services = [] } = useServices(true);
  const { data: categories = [] } = useCategories();
  const { data: siteSettings } = useSiteSettings();
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingService, setDeletingService] = useState<Service | null>(null);

  useEffect(() => {
    if (!loading && adminChecked && (!user || !isAdmin)) {
      navigate("/login");
    }
  }, [user, isAdmin, loading, adminChecked, navigate]);

  if (loading || !adminChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground">Carregando...</div>
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  const handleSave = async (data: Partial<Service>) => {
    if (editingService) {
      const { error } = await supabase
        .from("services")
        .update(data)
        .eq("id", editingService.id);
      if (error) { toast.error("Erro ao salvar: " + error.message); throw error; }
      toast.success("Serviço atualizado!");
    } else {
      const { error } = await supabase
        .from("services")
        .insert(data as any);
      if (error) { toast.error("Erro ao cadastrar: " + error.message); throw error; }
      toast.success("Serviço cadastrado!");
    }
    queryClient.invalidateQueries({ queryKey: ["services"] });
  };

  const handleDelete = async () => {
    if (!deletingService) return;
    const { error } = await supabase.from("services").delete().eq("id", deletingService.id);
    if (error) { toast.error("Erro ao excluir: " + error.message); return; }
    toast.success("Serviço excluído!");
    queryClient.invalidateQueries({ queryKey: ["services"] });
    setDeleteOpen(false);
    setDeletingService(null);
  };

  const openEdit = (svc: Service) => {
    setEditingService(svc);
    setFormOpen(true);
  };

  const openNew = () => {
    setEditingService(null);
    setFormOpen(true);
  };

  const openDelete = (svc: Service) => {
    setDeletingService(svc);
    setDeleteOpen(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <OnboardingOverlay />

      {/* Admin header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">Painel Administrativo</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/"><Home className="mr-1.5 h-4 w-4" />Ver Site</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/senha"><KeyRound className="mr-1.5 h-4 w-4" />Alterar Senha</Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="mr-1.5 h-4 w-4" />Sair
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="analytics" className="w-full">
          <TabsList className="grid w-full grid-cols-6 mb-8">
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="services">Serviços</TabsTrigger>
            <TabsTrigger value="categories">Categorias</TabsTrigger>
            <TabsTrigger value="content">Conteúdo</TabsTrigger>
            <TabsTrigger value="theme">Visual</TabsTrigger>
            <TabsTrigger value="apikeys">API Keys</TabsTrigger>
          </TabsList>

          <TabsContent value="analytics">
            <AnalyticsSection services={services} categories={categories} />
          </TabsContent>

          <TabsContent value="services">
            <div className="rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border p-4">
                <h2 className="text-lg font-semibold text-card-foreground">Serviços Cadastrados</h2>
                <Button size="sm" onClick={openNew}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Novo Serviço
                </Button>
              </div>
              <div className="divide-y divide-border">
                {services.length === 0 && (
                  <p className="p-6 text-center text-muted-foreground">Nenhum serviço cadastrado.</p>
                )}
                {services.map((svc) => {
                  const Icon = getIcon(svc.icon || "Globe");
                  const cat = categories.find((c) => c.id === svc.category_id);
                  return (
                    <div key={svc.id} className="flex items-center gap-4 p-4 hover:bg-muted/40 transition-colors">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-card-foreground">{svc.name}</p>
                          {!svc.is_active && (
                            <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                              Inativo
                            </span>
                          )}
                        </div>
                        <p className="truncate text-sm text-muted-foreground">{svc.url}</p>
                      </div>
                      {cat && (
                        <span className="hidden rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground sm:inline-block">
                          {cat.name}
                        </span>
                      )}
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(svc)} title="Editar">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => openDelete(svc)} title="Excluir">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="categories">
            <CategoriesSection categories={categories} />
          </TabsContent>

          <TabsContent value="content">
            <ContentEditorSection settings={siteSettings} />
          </TabsContent>

          <TabsContent value="theme">
            <ThemeEditorSection settings={siteSettings} />
          </TabsContent>

          <TabsContent value="apikeys">
            <ApiKeysSection />
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialogs */}
      <ServiceFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        service={editingService}
        categories={categories}
        onSave={handleSave}
      />
      <DeleteConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        serviceName={deletingService?.name || ""}
        onConfirm={handleDelete}
      />
    </div>
  );
}
