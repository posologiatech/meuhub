import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import HealthChatBubble from "@/components/health/HealthChatBubble";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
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
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/health", icon: LayoutDashboard, label: "Dashboard", exact: true },
  { to: "/health/patient", icon: User, label: "Paciente" },
  { to: "/health/professionals", icon: Stethoscope, label: "Profissionais" },
  { to: "/health/appointments", icon: CalendarDays, label: "Consultas" },
  { to: "/health/exams", icon: TestTubes, label: "Exames" },
  { to: "/health/imaging", icon: ScanLine, label: "Imagem" },
  { to: "/health/prescriptions", icon: Pill, label: "Prescrições" },
  { to: "/org", icon: Building2, label: "Organização" },
];

export default function HealthLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { patients, selectedPatientId, selectedPatient, setSelectedPatientId } = usePatient();

  const getInitials = (name: string) => name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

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

        {/* Patient selector */}
        {patients.length > 0 && (
          <div className="p-3 border-b border-sidebar-border">
            <label className="text-[10px] uppercase tracking-wider text-sidebar-foreground/50 mb-1.5 block font-medium">
              Paciente ativo
            </label>
            <Select value={selectedPatientId} onValueChange={setSelectedPatientId}>
              <SelectTrigger className="w-full bg-sidebar-accent/30 border-sidebar-border text-sidebar-foreground text-sm h-9">
                <div className="flex items-center gap-2 truncate">
                  {selectedPatient && (
                    <Avatar className="h-5 w-5">
                      {selectedPatient.avatar_url && <AvatarImage src={selectedPatient.avatar_url} />}
                      <AvatarFallback className="text-[8px]">{getInitials(selectedPatient.full_name)}</AvatarFallback>
                    </Avatar>
                  )}
                  <SelectValue placeholder="Selecione" />
                </div>
              </SelectTrigger>
              <SelectContent>
                {patients.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-5 w-5">
                        {p.avatar_url && <AvatarImage src={p.avatar_url} />}
                        <AvatarFallback className="text-[8px]">{getInitials(p.full_name)}</AvatarFallback>
                      </Avatar>
                      {p.full_name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);

            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-primary"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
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

      <HealthChatBubble />
    </div>
  );
}
