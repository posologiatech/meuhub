import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X, LogIn, LayoutDashboard, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAdmin, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-lg">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
            SA
          </div>
          <span className="text-lg font-semibold tracking-tight text-foreground">
            Prof. Sérgio Araújo
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <a href="#servicos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Serviços
          </a>
          <a href="#sobre" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Sobre
          </a>
          {user && isAdmin ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to="/admin">
                  <LayoutDashboard className="mr-1.5 h-4 w-4" />
                  Painel
                </Link>
              </Button>
              <Button variant="ghost" size="sm" onClick={signOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link to="/login">
                <LogIn className="mr-1.5 h-4 w-4" />
                Admin
              </Link>
            </Button>
          )}
        </nav>

        <button
          className="md:hidden text-foreground"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-background p-4 md:hidden">
          <nav className="flex flex-col gap-3">
            <a
              href="#servicos"
              className="text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setMobileOpen(false)}
            >
              Serviços
            </a>
            <a
              href="#sobre"
              className="text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setMobileOpen(false)}
            >
              Sobre
            </a>
            {user && isAdmin ? (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/admin" onClick={() => setMobileOpen(false)}>
                    <LayoutDashboard className="mr-1.5 h-4 w-4" />
                    Painel
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" onClick={signOut}>
                  <LogOut className="mr-1.5 h-4 w-4" />
                  Sair
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" asChild>
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  <LogIn className="mr-1.5 h-4 w-4" />
                  Admin
                </Link>
              </Button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
