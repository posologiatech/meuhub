import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import {
  LayoutDashboard,
  User,
  Stethoscope,
  CalendarDays,
  TestTubes,
  ScanLine,
  Pill,
  ArrowLeft,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/health", icon: LayoutDashboard, label: "Dashboard", exact: true },
  { to: "/health/patient", icon: User, label: "Paciente" },
  { to: "/health/professionals", icon: Stethoscope, label: "Profissionais" },
  { to: "/health/appointments", icon: CalendarDays, label: "Consultas", disabled: true },
  { to: "/health/exams", icon: TestTubes, label: "Exames", disabled: true },
  { to: "/health/imaging", icon: ScanLine, label: "Imagem", disabled: true },
  { to: "/health/prescriptions", icon: Pill, label: "Prescrições", disabled: true },
];

export default function HealthLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar-background text-sidebar-foreground flex flex-col shrink-0">
        <div className="p-5 border-b border-sidebar-border">
          <h1 className="text-lg font-bold tracking-tight text-sidebar-primary">
            HealthCenter
          </h1>
          <p className="text-xs text-sidebar-foreground/60 mt-0.5">
            Central de Saúde
          </p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);

            return (
              <Link
                key={item.to}
                to={item.disabled ? "#" : item.to}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-primary"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                  item.disabled && "opacity-40 pointer-events-none"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
                {item.disabled && (
                  <span className="ml-auto text-[10px] uppercase tracking-wider opacity-60">
                    Em breve
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-sidebar-border space-y-1">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar ao Hub
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground"
            onClick={() => signOut()}
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sair
          </Button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto p-6 lg:p-10">{children}</div>
      </main>
    </div>
  );
}
