import { motion } from "framer-motion";
import { Globe, FileText, BookOpen, Stethoscope, ShieldCheck, Building2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const integrations = [
  {
    name: "HL7 FHIR",
    description: "Padrão internacional de interoperabilidade para conectar com prontuários eletrônicos, hospitais e laboratórios.",
    value: "Importação/exportação automática de dados clínicos",
    icon: Globe,
    status: "Em breve" as const,
  },
  {
    name: "OpenFDA API",
    description: "Base de dados da FDA sobre medicamentos, reações adversas e recalls de farmacovigilância.",
    value: "Análise de prescrições com dados oficiais",
    icon: ShieldCheck,
    status: "Em breve" as const,
  },
  {
    name: "PubMed / NCBI",
    description: "Acesso a artigos científicos e evidências clínicas atualizadas automaticamente.",
    value: "Recomendações fundamentadas em literatura",
    icon: BookOpen,
    status: "Disponível" as const,
  },
  {
    name: "ICD-11 (OMS)",
    description: "Classificação Internacional de Doenças para padronização de diagnósticos e condições.",
    value: "Diagnósticos padronizados internacionalmente",
    icon: FileText,
    status: "Em breve" as const,
  },
  {
    name: "ANVISA",
    description: "Dados regulatórios de medicamentos no Brasil — registros, bulas e alertas sanitários.",
    value: "Validação regulatória brasileira",
    icon: Stethoscope,
    status: "Em breve" as const,
  },
  {
    name: "TISS / ANS",
    description: "Padrão de comunicação com operadoras de saúde brasileiras para autorizações e guias.",
    value: "Integração com planos de saúde",
    icon: Building2,
    status: "Em breve" as const,
  },
];

export function IntegrationsSection() {
  return (
    <section className="py-24 bg-background">
      <div className="container mx-auto px-4 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-border/50 bg-muted/50 px-4 py-1.5 text-xs font-medium text-muted-foreground mb-4">
            <Globe className="h-3.5 w-3.5" />
            Interoperabilidade
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Integrações com APIs de Saúde
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Conectamos seu ecossistema de saúde com padrões internacionais e bases de dados regulatórias para decisões mais inteligentes.
          </p>
        </motion.div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {integrations.map((item, i) => (
            <motion.div
              key={item.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="group rounded-xl border border-border/50 bg-card p-6 transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <item.icon className="h-5 w-5" />
                </div>
                <Badge
                  variant={item.status === "Disponível" ? "default" : "secondary"}
                  className="text-[10px]"
                >
                  {item.status}
                </Badge>
              </div>
              <h3 className="text-base font-semibold text-foreground mb-2">
                {item.name}
              </h3>
              <p className="text-sm text-muted-foreground mb-3">
                {item.description}
              </p>
              <p className="text-xs font-medium text-primary/80">
                → {item.value}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
