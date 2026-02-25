import { useState, useEffect } from "react";
import { X, ChevronRight, ChevronLeft, Sparkles, FolderOpen, FileText, Palette, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    title: "Bem-vindo ao Painel! 🎉",
    description: "Este é o centro de controle do seu hub de serviços. Aqui você gerencia tudo: serviços, categorias, conteúdo e visual.",
    icon: BarChart3,
  },
  {
    title: "Serviços",
    description: "Adicione, edite e organize seus serviços. Cada serviço aparece como um card na página principal com link para a plataforma.",
    icon: Sparkles,
  },
  {
    title: "Categorias",
    description: "Organize seus serviços em categorias como 'Pesquisa & IA', 'Metodologias Ativas', etc. Você pode reordená-las facilmente.",
    icon: FolderOpen,
  },
  {
    title: "Editor de Conteúdo com IA",
    description: "Edite os textos do site e use a IA para reescrever ou gerar novos textos automaticamente. Perfeito para manter o site sempre atualizado.",
    icon: FileText,
  },
  {
    title: "Personalização Visual",
    description: "Mude as cores do site com paletas predefinidas ou peça sugestões à IA. Tudo é aplicado em tempo real!",
    icon: Palette,
  },
  {
    title: "Analytics",
    description: "Acompanhe cliques, usuários, receita e uso de IA de cada serviço. Seus serviços podem enviar métricas automaticamente via API.",
    icon: BarChart3,
  },
];

const ONBOARDING_KEY = "admin_onboarding_completed";

export function OnboardingOverlay() {
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const done = localStorage.getItem(ONBOARDING_KEY);
    if (!done) {
      setShow(true);
    }
  }, []);

  const handleComplete = () => {
    localStorage.setItem(ONBOARDING_KEY, "true");
    setShow(false);
  };

  const handleSkip = () => {
    localStorage.setItem(ONBOARDING_KEY, "true");
    setShow(false);
  };

  if (!show) return null;

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative mx-4 w-full max-w-lg rounded-2xl border border-border bg-card p-8 shadow-2xl">
        <button
          onClick={handleSkip}
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Icon className="h-8 w-8" />
          </div>

          <h2 className="mb-3 text-2xl font-bold text-foreground">{current.title}</h2>
          <p className="mb-8 text-muted-foreground leading-relaxed">{current.description}</p>

          {/* Progress dots */}
          <div className="mb-6 flex gap-2">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-2 rounded-full transition-all ${
                  i === step ? "w-8 bg-primary" : "w-2 bg-muted-foreground/30"
                }`}
              />
            ))}
          </div>

          <div className="flex gap-3 w-full">
            {step > 0 && (
              <Button variant="outline" onClick={() => setStep(step - 1)} className="flex-1">
                <ChevronLeft className="mr-1 h-4 w-4" />
                Anterior
              </Button>
            )}
            {isLast ? (
              <Button onClick={handleComplete} className="flex-1">
                Começar! 🚀
              </Button>
            ) : (
              <Button onClick={() => setStep(step + 1)} className="flex-1">
                Próximo
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            )}
          </div>

          {!isLast && (
            <button onClick={handleSkip} className="mt-4 text-sm text-muted-foreground hover:text-foreground">
              Pular tour
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
