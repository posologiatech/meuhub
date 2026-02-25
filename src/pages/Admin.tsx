import { useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { LayoutDashboard, Globe, LogOut, Home, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useServices, useCategories } from "@/hooks/useServices";
import { getIcon } from "@/lib/icons";

export default function Admin() {
  const { user, isAdmin, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const { data: services } = useServices();
  const { data: categories } = useCategories();

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) {
      navigate("/login");
    }
  }, [user, isAdmin, loading, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground">Carregando...</div>
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Admin header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground" style={{ fontFamily: "'DM Sans', sans-serif" }}>
              Painel Administrativo
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/">
                <Home className="mr-1.5 h-4 w-4" />
                Ver Site
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/senha">
                <KeyRound className="mr-1.5 h-4 w-4" />
                Alterar Senha
              </Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="mr-1.5 h-4 w-4" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Stats */}
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-6">
            <p className="text-sm text-muted-foreground">Serviços ativos</p>
            <p className="mt-1 text-3xl font-bold text-foreground">{services?.length || 0}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-6">
            <p className="text-sm text-muted-foreground">Categorias</p>
            <p className="mt-1 text-3xl font-bold text-foreground">{categories?.length || 0}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-6">
            <p className="text-sm text-muted-foreground">Status</p>
            <p className="mt-1 text-lg font-semibold text-accent">Online</p>
          </div>
        </div>

        {/* Services list */}
        <div className="rounded-xl border border-border bg-card">
          <div className="border-b border-border p-4">
            <h2 className="text-lg font-semibold text-card-foreground" style={{ fontFamily: "'DM Sans', sans-serif" }}>
              Serviços Cadastrados
            </h2>
          </div>
          <div className="divide-y divide-border">
            {services?.map((svc) => {
              const Icon = getIcon(svc.icon || "Globe");
              const cat = categories?.find((c) => c.id === svc.category_id);
              return (
                <div key={svc.id} className="flex items-center gap-4 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-card-foreground">{svc.name}</p>
                    <p className="truncate text-sm text-muted-foreground">{svc.url}</p>
                  </div>
                  {cat && (
                    <span className="hidden rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground sm:inline-block">
                      {cat.name}
                    </span>
                  )}
                  <a
                    href={svc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-accent transition-colors"
                  >
                    <Globe className="h-4 w-4" />
                  </a>
                </div>
              );
            })}
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          A gestão completa de serviços (CRUD, drag & drop, edição com IA) será implementada nas próximas etapas.
        </p>
      </div>
    </div>
  );
}
