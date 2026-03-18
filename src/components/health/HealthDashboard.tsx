import { Link } from "react-router-dom";
import { User, Stethoscope, CalendarDays, TestTubes, ScanLine, Pill, Activity } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const modules = [
  { to: "/health/patient", icon: User, label: "Paciente", desc: "Dados de identificação e histórico médico", ready: true },
  { to: "/health/professionals", icon: Stethoscope, label: "Profissionais", desc: "Cadastro de médicos e especialistas", ready: true },
  { to: "/health/appointments", icon: CalendarDays, label: "Consultas", desc: "Agenda de consultas médicas", ready: false },
  { to: "/health/exams", icon: TestTubes, label: "Exames de Sangue", desc: "Upload e análise via IA", ready: false },
  { to: "/health/imaging", icon: ScanLine, label: "Exames de Imagem", desc: "RX, US, RM, TC — análise de laudos", ready: false },
  { to: "/health/prescriptions", icon: Pill, label: "Prescrições", desc: "Extração de medicamentos via IA", ready: false },
];

export default function HealthDashboard() {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          HealthCenter
        </h1>
        <p className="text-muted-foreground mt-1">
          Central de acompanhamento de saúde com inteligência artificial
        </p>
      </div>

      {/* Avatar placeholder */}
      <Card className="mb-8 border-dashed border-2 border-muted-foreground/20">
        <CardContent className="flex items-center justify-center py-16 text-muted-foreground gap-3">
          <Activity className="h-8 w-8" />
          <div>
            <p className="font-medium">Avatar de Saúde</p>
            <p className="text-sm opacity-70">Disponível na Fase 4 — visualização interativa do corpo humano</p>
          </div>
        </CardContent>
      </Card>

      {/* Module grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {modules.map((m) => (
          <Link
            key={m.to}
            to={m.ready ? m.to : "#"}
            className={!m.ready ? "pointer-events-none" : ""}
          >
            <Card className={`h-full transition-shadow hover:shadow-md ${!m.ready ? "opacity-50" : ""}`}>
              <CardContent className="p-5">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <m.icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-foreground">{m.label}</h3>
                </div>
                <p className="text-sm text-muted-foreground">{m.desc}</p>
                {!m.ready && (
                  <span className="inline-block mt-2 text-[10px] uppercase tracking-wider text-muted-foreground bg-muted px-2 py-0.5 rounded">
                    Em breve
                  </span>
                )}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
