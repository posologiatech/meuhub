import { ReactNode, useState } from "react";
import { Link, useLocation, Navigate } from "react-router-dom";
import HealthChatBubble from "@/components/health/HealthChatBubble";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { useUserRole } from "@/hooks/useUserRole";
import {
  LayoutDashboard, User, Stethoscope, CalendarDays, TestTubes, ScanLine, Pill,
  LogOut, Building2, HeartPulse, Shield, FileText, CreditCard, BarChart3,
  Settings, PanelLeftClose, PanelLeft, HeartHandshake, Calculator, Clock,
  FileCheck, Users, ClipboardList, Bed, Building, Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";

// ── Sidebar items per role (100% distinct) ──────────────────────────

const patientNav = [
  { to: "/health", icon: LayoutDashboard, label: "Dashboard", exact: true },
  { to: "/health/appointments", icon: CalendarDays, label: "Consultas" },
  { to: "/health/exams", icon: TestTubes, label: "Exames" },
  { to: "/health/imaging", icon: ScanLine, label: "Imagem" },
  { to: "/health/prescriptions", icon: Pill, label: "Prescrições" },
  { to: "/health/my-professionals", icon: Stethoscope, label: "Meus Médicos" },
  { to: "/health/triage", icon: HeartHandshake, label: "Triagem IA" },
];

const professionalNav = [
  { to: "/health", icon: LayoutDashboard, label: "Dashboard", exact: true },
  { to: "/health/clinic-agenda", icon: CalendarDays, label: "Agenda" },
  { to: "/health/clinic-queue", icon: ClipboardList, label: "Fila de Atendimento" },
  { to: "/health/medical-record", icon: FileText, label: "Prontuário" },
  { to: "/health/digital-prescription", icon: Pill, label: "Prescrição" },
  { to: "/health/patient", icon: User, label: "Pacientes" },
  { to: "/health/clinical-documents", icon: FileCheck, label: "Documentos" },
  { to: "/health/calculators", icon: Calculator, label: "Calculadoras" },
  { to: "/health/exams", icon: TestTubes, label: "Exames" },
  { to: "/health/imaging", icon: ScanLine, label: "Imagem" },
  { to: "/health/triage", icon: HeartHandshake, label: "Triagem" },
];

const clinicAdminNav = [
  { to: "/health", icon: LayoutDashboard, label: "Dashboard", exact: true },
  { to: "/health/professionals", icon: Stethoscope, label: "Médicos / Equipe" },
  { to: "/health/waiting-list", icon: Clock, label: "Lista de Espera" },
  { to: "/health/analytics", icon: BarChart3, label: "Analytics" },
  { to: "/health/lgpd", icon: Shield, label: "LGPD / Compliance" },
  { to: "/health/pricing", icon: CreditCard, label: "Planos" },
];

const clinicAdminExtraNav = [
  { to: "/health/bed-management", icon: Bed, label: "Leitos" },
  { to: "/health/multi-unit", icon: Building, label: "Multi-unidade" },
  { to: "/health/hospital-dashboard", icon: BarChart3, label: "Indicadores" },
];

const clinicAdminSystemNav = [
  { to: "/health/admin", icon: Settings, label: "Painel Admin" },
  { to: "/health/api-docs", icon: Link2, label: "API & Webhooks" },
];

export default function HealthLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { signOut, isAdmin } = useAuth();
  const { patients, selectedPatientId, selectedPatient, setSelectedPatientId, isOrgUser, userOrg, userProfile } = usePatient();
  const { role } = useUserRole();
  const [collapsed, setCollapsed] = useState(false);

  const getInitials = (name: string) => name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

  const isActive = (to: string, exact?: boolean) =>
    exact ? location.pathname === to : location.pathname.startsWith(to);

  const NavItem = ({ to, icon: Icon, label, exact }: { to: string; icon: any; label: string; exact?: boolean }) => (
    <Link
      to={to}
      className={cn(
        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
        collapsed && "justify-center px-2",
        isActive(to, exact)
          ? "bg-sidebar-accent text-sidebar-primary"
          : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
      )}
      title={collapsed ? label : undefined}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {!collapsed && <span>{label}</span>}
    </Link>
  );

  const roleLabels: Record<string, string> = {
    patient: "Paciente",
    professional: "Profissional",
    clinic_admin: "Administrador",
  };

  // Patient selector: only for professionals (to pick which patient to attend)
  const showPatientSelector = role === "professional" && patients.length > 0;

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside className={cn(
        "bg-sidebar-background text-sidebar-foreground flex flex-col shrink-0 border-r border-sidebar-border transition-all duration-200",
        collapsed ? "w-16" : "w-64"
      )}>
        {/* Header */}
        <div className={cn("p-4 border-b border-sidebar-border flex items-center", collapsed ? "justify-center" : "justify-between")}>
          {!collapsed ? (
            <div className="flex items-center gap-2 min-w-0">
              {isOrgUser && userOrg ? (
                <>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                    {userOrg.logo_url ? (
                      <img src={userOrg.logo_url} alt="" className="h-6 w-6 rounded" />
                    ) : (
                      <Building2 className="h-4 w-4 text-primary" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-sm font-bold tracking-tight text-sidebar-primary truncate">{userOrg.name}</h1>
                    <Badge variant="outline" className="text-[9px] px-1 py-0">{roleLabels[role]}</Badge>
                  </div>
                </>
              ) : (
                <>
                  <Avatar className="h-8 w-8 shrink-0">
                    {userProfile?.avatar_url && <AvatarImage src={userProfile.avatar_url} />}
                    <AvatarFallback className="text-[10px]">
                      {getInitials(userProfile?.display_name || "U")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <h1 className="text-sm font-bold tracking-tight text-sidebar-primary truncate">
                      {userProfile?.display_name || "HealthCenter"}
                    </h1>
                    <Badge variant="outline" className="text-[9px] px-1 py-0">{roleLabels[role]}</Badge>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              {isOrgUser ? <Building2 className="h-4 w-4 text-primary" /> : <HeartPulse className="h-4 w-4 text-primary" />}
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className={cn("h-7 w-7 text-sidebar-foreground/50 hover:text-sidebar-foreground", collapsed && "absolute -right-3 top-4 z-10 bg-sidebar-background border border-sidebar-border rounded-full shadow-sm")}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <PanelLeft className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
          </Button>
        </div>

        {/* Patient selector — only for professionals */}
        {showPatientSelector && !collapsed && (
          <div className="p-3 border-b border-sidebar-border">
            <label className="text-[10px] uppercase tracking-wider text-sidebar-foreground/50 mb-1.5 block font-medium">
              Paciente
            </label>
            <Select value={selectedPatientId} onValueChange={setSelectedPatientId}>
              <SelectTrigger className="w-full bg-sidebar-accent/30 border-sidebar-border text-sidebar-foreground text-sm h-9">
                <SelectValue placeholder="Selecione" />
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

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {/* Role-specific section label */}
          {!collapsed && (
            <p className="text-[10px] uppercase tracking-wider text-sidebar-foreground/40 font-semibold px-3 pt-1 pb-1">
              {role === "patient" ? "Minha Saúde" : role === "professional" ? "Atendimento" : "Gestão"}
            </p>
          )}

          {/* Main nav based on role */}
          {role === "patient" && patientNav.map(item => <NavItem key={item.to} {...item} />)}
          {role === "professional" && professionalNav.map(item => <NavItem key={item.to} {...item} />)}
          {role === "clinic_admin" && (
            <>
              {clinicAdminNav.map(item => <NavItem key={item.to} {...item} />)}

              {/* Org admin: team */}
              <NavItem to="/health/org-admin" icon={Users} label="Equipe" />

              {/* Hospital features for enterprise */}
              {isOrgUser && (
                <>
                  <Separator className="my-3 bg-sidebar-border" />
                  {!collapsed && (
                    <p className="text-[10px] uppercase tracking-wider text-sidebar-foreground/40 font-semibold px-3 pt-1 pb-1">
                      Hospitalar
                    </p>
                  )}
                  {clinicAdminExtraNav.map(item => <NavItem key={item.to} {...item} />)}
                </>
              )}

              {/* System admin */}
              {isAdmin && (
                <>
                  <Separator className="my-3 bg-sidebar-border" />
                  {!collapsed && (
                    <p className="text-[10px] uppercase tracking-wider text-destructive/70 font-semibold px-3 pt-1 pb-1">
                      Sistema
                    </p>
                  )}
                  {clinicAdminSystemNav.map(item => <NavItem key={item.to} {...item} />)}
                </>
              )}
            </>
          )}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-sidebar-border">
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "w-full text-sidebar-foreground/70 hover:text-sidebar-foreground",
              collapsed ? "justify-center px-0" : "justify-start"
            )}
            onClick={() => signOut()}
            title="Sair"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="ml-2">Sair</span>}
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
