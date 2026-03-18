import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  LayoutGrid, BarChart3, Sparkles, Settings, Plus, Pencil, Trash2,
  LogOut, Home, KeyRound, Menu, Upload, CheckCircle, BookOpen, Lightbulb, HeartPulse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "@/hooks/useTranslation";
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
import { IntegrationGuide } from "@/components/admin/IntegrationGuide";
import { BlogSection } from "@/components/admin/BlogSection";
import { IdeasSection } from "@/components/admin/IdeasSection";

type AdminTab = "services" | "stats" | "blog" | "ideas" | "ai" | "integration" | "settings";

export default function Admin() {
  const { user, isAdmin, loading, adminChecked, signOut } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data: services = [] } = useServices(true);
  const { data: categories = [] } = useCategories();
  const { data: siteSettings } = useSiteSettings();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTab>("services");
  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingService, setDeletingService] = useState<Service | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && adminChecked && (!user || !isAdmin)) navigate("/login");
  }, [user, isAdmin, loading, adminChecked, navigate]);

  if (loading || !adminChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground">{t("admin.loading")}</div>
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  const handleSave = async (data: Partial<Service>) => {
    if (editingService) {
      const { error } = await supabase.from("services").update(data).eq("id", editingService.id);
      if (error) { toast.error(t("admin.save_error") + ": " + error.message); throw error; }
      toast.success(t("admin.save_success"));
    } else {
      const { error } = await supabase.from("services").insert(data as any);
      if (error) { toast.error(t("admin.create_error") + ": " + error.message); throw error; }
      toast.success(t("admin.create_success"));
    }
    queryClient.invalidateQueries({ queryKey: ["services"] });
  };

  const handleDelete = async () => {
    if (!deletingService) return;
    const { error } = await supabase.from("services").delete().eq("id", deletingService.id);
    if (error) { toast.error(t("admin.delete_error") + ": " + error.message); return; }
    toast.success(t("admin.delete_success"));
    queryClient.invalidateQueries({ queryKey: ["services"] });
    setDeleteOpen(false);
    setDeletingService(null);
  };

  const openEdit = (svc: Service) => { setEditingService(svc); setFormOpen(true); };
  const openNew = () => { setEditingService(null); setFormOpen(true); };
  const openDelete = (svc: Service) => { setDeletingService(svc); setDeleteOpen(true); };

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutGrid }[] = [
    { id: "services", label: t("nav.services"), icon: LayoutGrid },
    { id: "stats", label: t("admin.analytics"), icon: BarChart3 },
    { id: "blog", label: "Blog", icon: BookOpen },
    { id: "ideas", label: "Ideias", icon: Lightbulb },
    { id: "integration", label: "Integração", icon: KeyRound },
    { id: "ai", label: t("admin.ai_design"), icon: Sparkles },
    { id: "settings", label: t("admin.settings"), icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-background pb-20">
      <OnboardingOverlay />

      <header className="sticky top-0 z-40 border-b border-border/30 bg-background/80 backdrop-blur-xl">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setMenuOpen(!menuOpen)} className="text-muted-foreground hover:text-foreground">
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-bold text-foreground">
              {activeTab === "services" && t("admin.managed")}
              {activeTab === "stats" && t("admin.analytics")}
              {activeTab === "blog" && "Blog"}
              {activeTab === "ideas" && "Ideias"}
              {activeTab === "integration" && "Integração"}
              {activeTab === "ai" && t("admin.ai_design")}
              {activeTab === "settings" && t("admin.settings")}
            </h1>
          </div>
          {activeTab === "services" && (
            <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20" onClick={openNew}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t("admin.add_new")}
            </Button>
          )}
        </div>

        {menuOpen && (
          <div className="absolute top-full left-0 right-0 z-50 border-b border-border/30 bg-card/95 backdrop-blur-xl p-3 space-y-1">
            <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors" onClick={() => setMenuOpen(false)}>
              <Home className="h-4 w-4" />
              {t("admin.view_site")}
            </Link>
            <Link to="/health" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors" onClick={() => setMenuOpen(false)}>
              <HeartPulse className="h-4 w-4" />
              HealthCenter
            </Link>
            <Link to="/admin/senha" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors" onClick={() => setMenuOpen(false)}>
              <KeyRound className="h-4 w-4" />
              {t("admin.change_password")}
            </Link>
            <button onClick={() => { signOut(); setMenuOpen(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors">
              <LogOut className="h-4 w-4" />
              {t("nav.logout")}
            </button>
          </div>
        )}
      </header>

      <main className="px-4 py-5 sm:px-6 max-w-4xl mx-auto">
        {activeTab === "services" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                {t("admin.inventory")}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <CheckCircle className="h-3 w-3" />
                {t("admin.system_ok")}
              </span>
            </div>

            {services.map((svc) => {
              const Icon = getIcon(svc.icon || "Globe");
              const cat = categories.find((c) => c.id === svc.category_id);
              return (
                <div key={svc.id} className="group rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm p-4 transition-all hover:border-primary/30">
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-7 w-7" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-foreground truncate">{svc.name}</h3>
                        {!svc.is_active && (
                          <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">OFF</span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{cat?.name || t("admin.no_category")}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(svc)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors" title="Edit">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => window.open(svc.url, "_blank")} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors" title="Open">
                        <Upload className="h-4 w-4" />
                      </button>
                      <button onClick={() => openDelete(svc)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors" title="Delete">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <button onClick={openNew} className="w-full rounded-2xl border-2 border-dashed border-border/50 p-8 text-center transition-colors hover:border-primary/40 hover:bg-primary/5">
              <Plus className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">{t("admin.register_module")}</p>
            </button>

            <div onClick={() => setActiveTab("ai")} className="cursor-pointer rounded-2xl border border-border/50 bg-gradient-to-r from-primary/5 to-accent/5 p-5 transition-all hover:border-primary/30">
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5 text-primary" />
                <h3 className="font-semibold text-foreground">{t("admin.ai_personalization")}</h3>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{t("admin.ai_personalization_desc")}</p>
            </div>

            <div className="mt-6">
              <CategoriesSection categories={categories} />
            </div>
          </div>
        )}

        {activeTab === "stats" && <AnalyticsSection services={services} categories={categories} />}
        {activeTab === "blog" && <BlogSection />}
        {activeTab === "ideas" && <IdeasSection />}
        {activeTab === "integration" && <IntegrationGuide services={services} />}
        {activeTab === "ai" && (
          <div className="space-y-8">
            <ContentEditorSection settings={siteSettings} />
            <ThemeEditorSection settings={siteSettings} />
          </div>
        )}
        {activeTab === "settings" && <div className="space-y-8"><ApiKeysSection /></div>}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border/30 bg-card/80 backdrop-blur-xl safe-area-bottom">
        <div className="mx-auto flex max-w-lg">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button key={tab.id} onClick={() => { setActiveTab(tab.id); setMenuOpen(false); }} className={`flex flex-1 flex-col items-center gap-1 py-3 text-[10px] font-medium transition-colors ${isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
                <tab.icon className={`h-5 w-5 ${isActive ? "text-primary" : ""}`} />
                {tab.label}
              </button>
            );
          })}
          <Link to="/health" className="flex flex-1 flex-col items-center gap-1 py-3 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground">
            <HeartPulse className="h-5 w-5" />
            Saúde
          </Link>
        </div>
      </nav>

      <ServiceFormDialog open={formOpen} onOpenChange={setFormOpen} service={editingService} categories={categories} onSave={handleSave} />
      <DeleteConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen} serviceName={deletingService?.name || ""} onConfirm={handleDelete} />
    </div>
  );
}
