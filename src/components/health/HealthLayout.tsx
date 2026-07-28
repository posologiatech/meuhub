import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import HealthChatBubble from "@/components/health/HealthChatBubble";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import {
  LogOut,
  HeartPulse,
  ChevronLeft,
  Settings,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

export default function HealthLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, isAdmin } = useAuth();
  const { patients, selectedPatientId, selectedPatient, setSelectedPatientId, userProfile } = usePatient();

  const getInitials = (name: string) => name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

  const isHome = location.pathname === "/health";

  return (
    <div className="min-h-screen bg-background">
      {/* Top header */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-14 px-4 sm:px-6">
          {/* Left: back + branding */}
          <div className="flex items-center gap-3 min-w-0">
            {!isHome && (
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => navigate("/health")}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
            )}
            <Link to="/health" className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                <HeartPulse className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0 hidden sm:block">
                <p className="text-sm font-bold text-foreground truncate">
                  {selectedPatient?.full_name || userProfile?.display_name || "HealthCenter"}
                </p>
              </div>
            </Link>
          </div>

          {/* Center: patient selector (when multiple) */}
          {patients.length > 1 && (
            <div className="hidden md:block">
              <Select value={selectedPatientId} onValueChange={setSelectedPatientId}>
                <SelectTrigger className="w-48 h-8 text-xs bg-muted/50 border-border/50">
                  <SelectValue placeholder="Selecionar perfil" />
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

          {/* Right: actions */}
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => navigate("/health/docs")}
              title="Documentação do Sistema"
            >
              <BookOpen className="h-4 w-4 text-primary" />
              <span className="hidden sm:inline">Docs</span>
            </Button>
            {isAdmin && (
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => navigate("/health/admin")} title="Painel Admin">
                <Settings className="h-4 w-4" />
              </Button>
            )}
            <Avatar className="h-8 w-8 border border-border cursor-pointer" onClick={() => navigate("/health/patient")}>
              {selectedPatient?.avatar_url && <AvatarImage src={selectedPatient.avatar_url} />}
              <AvatarFallback className="text-[10px]">
                {getInitials(selectedPatient?.full_name || userProfile?.display_name || "U")}
              </AvatarFallback>
            </Avatar>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => signOut()} title="Sair">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>

      <HealthChatBubble />
    </div>
  );
}
