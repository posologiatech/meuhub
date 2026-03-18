import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X, LogIn, LayoutDashboard, LogOut, HeartPulse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "@/hooks/useTranslation";
import { PreferencesControls } from "@/components/PreferencesControls";

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAdmin, signOut } = useAuth();
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-50 border-b border-border/30 bg-background/60 backdrop-blur-xl">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-xs">
            SA
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            Posologia
          </span>
        </Link>

        <nav className="hidden items-center gap-4 md:flex">
          <a href="#servicos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            {t("nav.services")}
          </a>
          <a href="#sobre" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            {t("nav.about")}
          </a>
          <Link to="/blog" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Blog
          </Link>

          <PreferencesControls />

          {user ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="border-border/50" asChild>
                <Link to="/health">
                  <HeartPulse className="mr-1.5 h-4 w-4" />
                  HealthCenter
                </Link>
              </Button>
              {isAdmin && (
                <Button variant="outline" size="sm" className="border-border/50" asChild>
                  <Link to="/admin">
                    <LayoutDashboard className="mr-1.5 h-4 w-4" />
                    {t("nav.panel")}
                  </Link>
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={signOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90" asChild>
              <Link to="/login">
                {t("nav.enter")}
              </Link>
            </Button>
          )}
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          <PreferencesControls />
          <button
            className="text-foreground"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border/30 bg-background/95 backdrop-blur-xl p-4 md:hidden">
          <nav className="flex flex-col gap-3">
            <a href="#servicos" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => setMobileOpen(false)}>
              {t("nav.services")}
            </a>
            <a href="#sobre" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => setMobileOpen(false)}>
              {t("nav.about")}
            </a>
            <Link to="/blog" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => setMobileOpen(false)}>
              Blog
            </Link>
            {user ? (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/health" onClick={() => setMobileOpen(false)}>
                    <HeartPulse className="mr-1.5 h-4 w-4" />
                    HealthCenter
                  </Link>
                </Button>
                {isAdmin && (
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/admin" onClick={() => setMobileOpen(false)}>
                      <LayoutDashboard className="mr-1.5 h-4 w-4" />
                      {t("nav.panel")}
                    </Link>
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={signOut}>
                  <LogOut className="mr-1.5 h-4 w-4" />
                  {t("nav.logout")}
                </Button>
              </>
            ) : (
              <Button size="sm" className="bg-primary text-primary-foreground" asChild>
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  {t("nav.enter")}
                </Link>
              </Button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
