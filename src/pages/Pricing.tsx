import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import {
  Check, X, Star, Building2, Crown, Loader2, Settings,
  Stethoscope, Hospital, HeartPulse, CalendarDays, Users,
  FileText, Activity, Shield, BarChart3, Globe, Pill,
  ClipboardList, Bed, Building, Network,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

const TIERS = {
  clinic: {
    price_id: "price_1TDOxGH9hwvGrNdU48A1HX8O",
    product_id: "prod_UBmWGMN4ZOUo6T",
  },
  enterprise: {
    price_id: "price_1TDOxnH9hwvGrNdUJXao4sPq",
    product_id: "prod_UBmW0MKPp6yw4F",
  },
};

interface FeatureItem {
  label: string;
  icon: any;
  free: boolean | string;
  clinic: boolean | string;
  enterprise: boolean | string;
}

interface FeatureSection {
  title: string;
  icon: any;
  badge?: string;
  features: FeatureItem[];
}

const featureSections: FeatureSection[] = [
  {
    title: "Saúde Pessoal",
    icon: HeartPulse,
    features: [
      { label: "Pacientes", icon: Users, free: "1", clinic: "Até 50", enterprise: "Ilimitado" },
      { label: "Profissionais vinculados", icon: Stethoscope, free: false, clinic: "Até 3", enterprise: "Ilimitado" },
      { label: "Upload de exames com IA", icon: Activity, free: "Básica", clinic: "Avançada", enterprise: "Avançada" },
      { label: "Health Score", icon: HeartPulse, free: true, clinic: true, enterprise: true },
      { label: "Dashboard de saúde", icon: BarChart3, free: true, clinic: true, enterprise: true },
      { label: "Compartilhamento por link", icon: Globe, free: true, clinic: true, enterprise: true },
      { label: "Alertas inteligentes", icon: Shield, free: false, clinic: true, enterprise: true },
      { label: "Relatórios PDF com IA", icon: FileText, free: false, clinic: true, enterprise: true },
    ],
  },
  {
    title: "Clínicas e Consultórios",
    icon: Stethoscope,
    badge: "Clínica+",
    features: [
      { label: "Agenda integrada", icon: CalendarDays, free: false, clinic: true, enterprise: true },
      { label: "Fila de atendimento", icon: ClipboardList, free: false, clinic: true, enterprise: true },
      { label: "Receituário digital", icon: Pill, free: false, clinic: true, enterprise: true },
      { label: "Portal do profissional", icon: Stethoscope, free: false, clinic: true, enterprise: true },
      { label: "Relatórios de produtividade", icon: BarChart3, free: false, clinic: true, enterprise: true },
      { label: "Prontuário simplificado", icon: FileText, free: false, clinic: true, enterprise: true },
    ],
  },
  {
    title: "Hospitais",
    icon: Hospital,
    badge: "Enterprise",
    features: [
      { label: "Multi-unidade / filiais", icon: Building, free: false, clinic: false, enterprise: true },
      { label: "Gestão de leitos e internações", icon: Bed, free: false, clinic: false, enterprise: true },
      { label: "Centro cirúrgico", icon: Activity, free: false, clinic: false, enterprise: "Em breve" },
      { label: "Farmácia hospitalar", icon: Pill, free: false, clinic: false, enterprise: "Em breve" },
      { label: "Painel de indicadores hospitalares", icon: BarChart3, free: false, clinic: false, enterprise: true },
    ],
  },
  {
    title: "Operadoras de Saúde",
    icon: Network,
    badge: "Enterprise",
    features: [
      { label: "Gestão de beneficiários", icon: Users, free: false, clinic: false, enterprise: true },
      { label: "Autorização TISS", icon: FileText, free: false, clinic: false, enterprise: true },
      { label: "Auditoria de contas médicas", icon: Shield, free: false, clinic: false, enterprise: true },
      { label: "Analytics populacional", icon: BarChart3, free: false, clinic: false, enterprise: true },
      { label: "Rede credenciada", icon: Globe, free: false, clinic: false, enterprise: "Em breve" },
    ],
  },
  {
    title: "Infraestrutura & Compliance",
    icon: Shield,
    features: [
      { label: "API REST", icon: Globe, free: false, clinic: false, enterprise: true },
      { label: "Webhooks", icon: Activity, free: false, clinic: false, enterprise: true },
      { label: "Dashboard LGPD / Auditoria", icon: Shield, free: false, clinic: false, enterprise: true },
      { label: "SLA garantido", icon: FileText, free: false, clinic: false, enterprise: true },
      { label: "Suporte dedicado 24/7", icon: Users, free: false, clinic: false, enterprise: true },
      { label: "Treinamento da equipe", icon: Stethoscope, free: false, clinic: false, enterprise: true },
    ],
  },
];

const plans = [
  { key: "free", name: "Pessoal", price: "Grátis", period: "", desc: "Pessoas físicas", icon: Star, variant: "outline" as const },
  { key: "clinic", name: "Clínica", price: "R$199", period: "/mês", desc: "Clínicas e consultórios", icon: Building2, variant: "default" as const, highlighted: true, badge: "Mais Popular" },
  { key: "enterprise", name: "Enterprise", price: "R$999", period: "/mês", desc: "Hospitais e operadoras", icon: Crown, variant: "outline" as const },
];

function FeatureCell({ value }: { value: boolean | string }) {
  if (value === false) return <X className="h-4 w-4 text-muted-foreground/30 mx-auto" />;
  if (value === true) return <Check className="h-4 w-4 text-primary mx-auto" />;
  if (value === "Em breve") return <Badge variant="outline" className="text-[10px] px-1.5 py-0 mx-auto">Em breve</Badge>;
  return <span className="text-xs font-medium text-foreground">{value}</span>;
}

export default function Pricing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState<any>(null);
  const [checkingSubscription, setCheckingSubscription] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({ "Saúde Pessoal": true });

  useEffect(() => {
    if (user) checkSubscription();
  }, [user]);

  const checkSubscription = async () => {
    setCheckingSubscription(true);
    try {
      const { data, error } = await supabase.functions.invoke("check-subscription");
      if (!error && data) setSubscription(data);
    } catch (e) { console.error(e); }
    setCheckingSubscription(false);
  };

  const handleSubscribe = async (planKey: string) => {
    if (!user) { navigate("/login"); return; }
    if (planKey === "free") { navigate("/health"); return; }
    const tier = TIERS[planKey as keyof typeof TIERS];
    if (!tier) return;
    setLoadingPlan(planKey);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", { body: { price_id: tier.price_id } });
      if (error) throw error;
      if (data?.url) window.open(data.url, "_blank");
    } catch (e: any) {
      toast({ title: "Erro ao iniciar checkout", description: e?.message, variant: "destructive" });
    }
    setLoadingPlan(null);
  };

  const handleManageSubscription = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("customer-portal");
      if (error) throw error;
      if (data?.url) window.open(data.url, "_blank");
    } catch (e: any) {
      toast({ title: "Erro ao abrir portal", description: e?.message, variant: "destructive" });
    }
  };

  const getCurrentPlan = () => {
    if (!subscription?.subscribed) return "free";
    if (subscription.product_id === TIERS.enterprise.product_id) return "enterprise";
    if (subscription.product_id === TIERS.clinic.product_id) return "clinic";
    return "free";
  };

  const currentPlan = getCurrentPlan();

  return (
    <div className="space-y-12">
      {subscription?.subscribed && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={handleManageSubscription}>
            <Settings className="h-4 w-4 mr-1.5" />Gerenciar Assinatura
          </Button>
        </div>
      )}

      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold tracking-tight text-foreground mb-4">Planos HealthCenter</h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Escolha o plano ideal para o seu perfil — pessoa física, clínica ou hospital.
        </p>
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
        {plans.map((plan) => {
          const isCurrent = currentPlan === plan.key;
          return (
            <Card key={plan.key} className={cn(
              "relative flex flex-col transition-all",
              plan.highlighted && "ring-2 ring-primary shadow-lg scale-[1.02]",
              isCurrent && "ring-2 ring-emerald-500"
            )}>
              {plan.badge && !isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-primary text-primary-foreground px-3 py-1">{plan.badge}</Badge>
                </div>
              )}
              {isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-emerald-500 text-white px-3 py-1">Seu Plano</Badge>
                </div>
              )}
              <CardHeader className="pb-2 pt-6 text-center">
                <plan.icon className="h-8 w-8 text-primary mx-auto mb-2" />
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <p className="text-xs text-muted-foreground">{plan.desc}</p>
                <div className="mt-3">
                  <span className="text-3xl font-bold text-foreground">{plan.price}</span>
                  <span className="text-muted-foreground text-sm">{plan.period}</span>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {isCurrent ? (
                  <Button variant="outline" className="w-full border-emerald-500 text-emerald-600" disabled>Plano Atual</Button>
                ) : (
                  <Button
                    variant={plan.variant}
                    className={cn("w-full", plan.highlighted && "bg-primary text-primary-foreground hover:bg-primary/90")}
                    onClick={() => handleSubscribe(plan.key)}
                    disabled={loadingPlan === plan.key}
                  >
                    {loadingPlan === plan.key && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {plan.key === "free" ? "Começar Grátis" : `Assinar ${plan.name}`}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Feature comparison by segment */}
      <div className="max-w-5xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-8">Comparativo completo por segmento</h2>

        <div className="space-y-3">
          {featureSections.map((section) => (
            <Collapsible
              key={section.title}
              open={openSections[section.title] ?? false}
              onOpenChange={(open) => setOpenSections(prev => ({ ...prev, [section.title]: open }))}
            >
              <CollapsibleTrigger className="w-full">
                <Card className="hover:bg-muted/30 transition-colors">
                  <CardContent className="py-3 px-5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <section.icon className="h-5 w-5 text-primary" />
                      <span className="font-semibold text-sm">{section.title}</span>
                      {section.badge && (
                        <Badge variant="outline" className="text-[10px]">{section.badge}</Badge>
                      )}
                    </div>
                    <ChevronDown className={cn(
                      "h-4 w-4 text-muted-foreground transition-transform",
                      openSections[section.title] && "rotate-180"
                    )} />
                  </CardContent>
                </Card>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Card className="mt-1 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="text-left py-2.5 px-4 font-medium text-muted-foreground w-[40%]">Funcionalidade</th>
                          <th className="text-center py-2.5 px-3 font-medium text-muted-foreground w-[20%]">Pessoal</th>
                          <th className="text-center py-2.5 px-3 font-medium text-primary w-[20%]">Clínica</th>
                          <th className="text-center py-2.5 px-3 font-medium text-muted-foreground w-[20%]">Enterprise</th>
                        </tr>
                      </thead>
                      <tbody>
                        {section.features.map((f, i) => (
                          <tr key={f.label} className={cn("border-b last:border-0", i % 2 === 0 && "bg-muted/10")}>
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-2">
                                <f.icon className="h-3.5 w-3.5 text-muted-foreground" />
                                <span>{f.label}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center"><FeatureCell value={f.free} /></td>
                            <td className="py-2.5 px-3 text-center"><FeatureCell value={f.clinic} /></td>
                            <td className="py-2.5 px-3 text-center"><FeatureCell value={f.enterprise} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      </div>

      {/* White-label */}
      <div className="max-w-3xl mx-auto text-center">
        <Card className="bg-muted/30">
          <CardContent className="py-8 px-6">
            <Crown className="h-8 w-8 text-primary mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2">White-Label</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Tenha o HealthCenter com sua marca, domínio próprio e customização completa.
            </p>
            <Button variant="outline" onClick={() => window.open("mailto:contato@healthcenter.app?subject=White-Label", "_blank")}>
              Solicitar Proposta
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* FAQ */}
      <div className="max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-8">Perguntas Frequentes</h2>
        <div className="space-y-4">
          {[
            { q: "Posso trocar de plano a qualquer momento?", a: "Sim! Você pode fazer upgrade ou downgrade do seu plano quando quiser. O valor será ajustado proporcionalmente." },
            { q: "Os dados do paciente ficam seguros?", a: "Absolutamente. Utilizamos criptografia de ponta a ponta, políticas de Row Level Security (RLS) e seguimos as diretrizes da LGPD." },
            { q: "A IA substitui o médico?", a: "Não. A IA é uma ferramenta de apoio que organiza e analisa dados, mas todas as decisões clínicas devem ser tomadas por profissionais qualificados." },
            { q: "O que está incluso no plano Enterprise para hospitais?", a: "Gestão de leitos, multi-unidade, centro cirúrgico, farmácia hospitalar, analytics populacional, TISS, LGPD e API completa." },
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
  );
}
