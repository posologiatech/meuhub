import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Star, Building2, Crown, ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

const plans = [
  {
    name: "Pessoal",
    price: "Grátis",
    period: "",
    description: "Para uso pessoal e familiar",
    badge: null,
    features: [
      "1 paciente",
      "Upload de exames com IA básica",
      "Health Score",
      "Dashboard de saúde",
      "Compartilhamento por link",
    ],
    cta: "Começar Grátis",
    variant: "outline" as const,
    icon: Star,
  },
  {
    name: "Clínica",
    price: "R$199",
    period: "/mês",
    description: "Para clínicas e consultórios",
    badge: "Mais Popular",
    features: [
      "Até 50 pacientes",
      "IA completa (análise avançada)",
      "3 profissionais",
      "Portal do profissional",
      "Compartilhamento seguro",
      "Relatórios PDF com IA",
      "Alertas inteligentes",
      "Health Score detalhado",
      "Suporte prioritário",
    ],
    cta: "Assinar Clínica",
    variant: "default" as const,
    icon: Building2,
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "R$999",
    period: "/mês",
    description: "Para hospitais e operadoras",
    badge: null,
    features: [
      "Pacientes ilimitados",
      "Profissionais ilimitados",
      "IA completa + API REST",
      "Dashboard LGPD/Auditoria",
      "Analytics populacional",
      "Webhooks e integrações",
      "Suporte dedicado 24/7",
      "SLA garantido",
      "Treinamento da equipe",
    ],
    cta: "Falar com Vendas",
    variant: "outline" as const,
    icon: Crown,
  },
];

export default function Pricing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-16">
        {/* Hero */}
        <div className="text-center mb-16">
          <h1 className="text-4xl font-bold tracking-tight text-foreground mb-4">
            Planos HealthCenter
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Escolha o plano ideal para transformar a gestão de saúde da sua clínica com inteligência artificial.
          </p>
        </div>

        {/* Pricing cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {plans.map((plan) => (
            <Card
              key={plan.name}
              className={cn(
                "relative flex flex-col transition-all",
                plan.highlighted && "ring-2 ring-primary shadow-lg scale-105"
              )}
            >
              {plan.badge && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-primary text-primary-foreground px-3 py-1">{plan.badge}</Badge>
                </div>
              )}
              <CardHeader className="pb-4 pt-6">
                <div className="flex items-center gap-2 mb-2">
                  <plan.icon className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                </div>
                <p className="text-sm text-muted-foreground">{plan.description}</p>
                <div className="mt-4">
                  <span className="text-4xl font-bold text-foreground">{plan.price}</span>
                  <span className="text-muted-foreground">{plan.period}</span>
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                <ul className="space-y-3 flex-1 mb-6">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm">
                      <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  variant={plan.variant}
                  className={cn("w-full", plan.highlighted && "bg-primary text-primary-foreground hover:bg-primary/90")}
                  onClick={() => {
                    if (plan.name === "Enterprise") {
                      window.open("mailto:contato@healthcenter.app?subject=Plano Enterprise", "_blank");
                    } else if (plan.name === "Pessoal") {
                      navigate("/health");
                    } else {
                      // Stripe checkout would go here
                      navigate("/health");
                    }
                  }}
                >
                  {plan.cta}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* White-label CTA */}
        <div className="mt-16 text-center">
          <Card className="max-w-3xl mx-auto bg-muted/30">
            <CardContent className="py-8 px-6">
              <Crown className="h-8 w-8 text-primary mx-auto mb-4" />
              <h3 className="text-xl font-bold mb-2">White-Label</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Tenha o HealthCenter com sua marca, domínio próprio e customização completa.
                Ideal para redes de clínicas e operadoras de saúde.
              </p>
              <Button variant="outline" onClick={() => window.open("mailto:contato@healthcenter.app?subject=White-Label", "_blank")}>
                Solicitar Proposta
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* FAQ */}
        <div className="mt-16 max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-8">Perguntas Frequentes</h2>
          <div className="space-y-4">
            {[
              { q: "Posso trocar de plano a qualquer momento?", a: "Sim! Você pode fazer upgrade ou downgrade do seu plano quando quiser. O valor será ajustado proporcionalmente." },
              { q: "Os dados do paciente ficam seguros?", a: "Absolutamente. Utilizamos criptografia de ponta a ponta, políticas de Row Level Security (RLS) e seguimos as diretrizes da LGPD para proteção de dados de saúde." },
              { q: "A IA substitui o médico?", a: "Não. A IA é uma ferramenta de apoio que organiza e analisa dados, mas todas as decisões clínicas devem ser tomadas por profissionais de saúde qualificados." },
              { q: "Preciso instalar algum software?", a: "Não. O HealthCenter é 100% web, acessível de qualquer navegador em computador, tablet ou celular." },
            ].map((faq, i) => (
              <Card key={i}>
                <CardContent className="py-4 px-5">
                  <h3 className="font-semibold text-sm mb-1">{faq.q}</h3>
                  <p className="text-xs text-muted-foreground">{faq.a}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
