import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  LayoutGrid, BarChart3, Sparkles, Settings, Plus, Pencil, Trash2,
  LogOut, Home, KeyRound, Menu, Upload, CheckCircle, BookOpen, Lightbulb, HeartPulse, Mail, Rocket,
  Link2, Server, Bookmark,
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
import { InvitesSection } from "@/components/admin/InvitesSection";
import { ServersSection } from "@/components/admin/ServersSection";
import { BookmarksSection } from "@/components/admin/BookmarksSection";
import { PipelineSection } from "@/components/admin/PipelineSection";
import { PipelineBanner } from "@/components/admin/PipelineBanner";
import ChangelogSection from "@/components/admin/ChangelogSection";
import { History } from "lucide-react";

type AdminTab = "links" | "stats" | "blog" | "ideas" | "invites" | "pipeline" | "integration" | "ai" | "changelog" | "settings";
type LinksSubTab = "services" | "servers" | "bookmarks";

export default function Admin() {
  const { user, isAdmin, loading, adminChecked, signOut } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data: services = [] } = useServices(true);
  const { data: categories = [] } = useCategories();
  const { data: siteSettings } = useSiteSettings();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTab>("links");
  const [linksSubTab, setLinksSubTab] = useState<LinksSubTab>("services");
  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingService, setDeletingService] = useState<Service | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  if (loading || !adminChecked) {
    return <div className="flex items-center justify-center py-12"><div className="text-muted-foreground">{t("admin.loading")}</div></div>;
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
    { id: "links", label: "Links", icon: Link2 },
    { id: "stats", label: t("admin.analytics"), icon: BarChart3 },
    { id: "blog", label: "Blog", icon: BookOpen },
    { id: "ideas", label: "Ideias", icon: Lightbulb },
    { id: "invites", label: "Convites", icon: Mail },
    { id: "pipeline", label: "Pipeline", icon: Rocket },
    { id: "integration", label: "Integração", icon: KeyRound },
    { id: "changelog", label: "Changelog", icon: History },
    { id: "ai", label: t("admin.ai_design"), icon: Sparkles },
    { id: "settings", label: t("admin.settings"), icon: Settings },
  ];

  const linksSubTabs: { id: LinksSubTab; label: string; icon: typeof LayoutGrid }[] = [
    { id: "services", label: "Serviços", icon: LayoutGrid },
    { id: "servers", label: "Servidores", icon: Server },
    { id: "bookmarks", label: "Favoritos", icon: Bookmark },
  ];

  return (
    <div>
      <OnboardingOverlay />
      <PipelineBanner onNavigate={() => setActiveTab("pipeline")} />

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 overflow-x-auto pb-4 border-b border-border mb-6">
        <div className="flex gap-1 items-center">
          {tabs.map((tab) => {
            const isAct = activeTab === tab.id;
            return (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${isAct ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
        <button onClick={() => navigate("/health/docs")} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap text-primary hover:bg-primary/10 ml-auto border border-primary/20 transition-colors">
          <BookOpen className="h-3.5 w-3.5" />
          Ver Documentação
        </button>
      </div>

      <div>
        {activeTab === "links" && (
          <div className="space-y-4">
            {/* Sub-tabs for Links */}
            <div className="flex gap-1 border-b border-border/50 pb-3">
              {linksSubTabs.map((sub) => {
                const isAct = linksSubTab === sub.id;
                return (
                  <button key={sub.id} onClick={() => setLinksSubTab(sub.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${isAct ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50"}`}>
                    <sub.icon className="h-3.5 w-3.5" />
                    {sub.label}
                  </button>
                );
              })}
              {linksSubTab === "services" && (
                <Button size="sm" className="ml-auto h-7 text-xs" onClick={openNew}>
                  <Plus className="mr-1 h-3.5 w-3.5" />Novo
                </Button>
              )}
            </div>

            {linksSubTab === "services" && (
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

            {linksSubTab === "servers" && <ServersSection />}
            {linksSubTab === "bookmarks" && <BookmarksSection />}
          </div>
        )}

        {activeTab === "stats" && <AnalyticsSection services={services} categories={categories} />}
        {activeTab === "blog" && <BlogSection />}
        {activeTab === "ideas" && <IdeasSection />}
        {activeTab === "invites" && <InvitesSection />}
        {activeTab === "pipeline" && <PipelineSection />}
        {activeTab === "integration" && <IntegrationGuide services={services} />}
        {activeTab === "changelog" && <ChangelogSection />}
        {activeTab === "ai" && (
          <div className="space-y-8">
            <ContentEditorSection settings={siteSettings} />
            <ThemeEditorSection settings={siteSettings} />
          </div>
        )}
        {activeTab === "settings" && <div className="space-y-8"><ApiKeysSection /></div>}
      </div>

      <ServiceFormDialog open={formOpen} onOpenChange={setFormOpen} service={editingService} categories={categories} onSave={handleSave} />
      <DeleteConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen} serviceName={deletingService?.name || ""} onConfirm={handleDelete} />
    </div>
  );
}
