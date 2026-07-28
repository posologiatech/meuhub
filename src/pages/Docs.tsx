import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, Heart, Shield, Users, Activity, Brain, FileText, Stethoscope,
  Share2, Building2, Key, Webhook, BarChart3, Bell, Pill, Eye, Camera,
  Database, Server, Lock, Code2, Cpu, Globe, CreditCard, ChevronRight,
  BookOpen, Layers, UserCheck, ClipboardList, Upload, Sparkles, TrendingUp
} from "lucide-react";

import { INITIAL_CHANGELOG } from "@/data/systemKnowledge";

interface Section {
  id: string;
  title: string;
  icon: typeof Heart;
}

const sections: Section[] = [
  { id: "overview", title: "Visão Geral", icon: BookOpen },
  { id: "changelog", title: "Histórico de Atualizações", icon: TrendingUp },
  { id: "patients", title: "Gestão de Pacientes", icon: Users },
  { id: "lab-exams", title: "Exames Laboratoriais", icon: Activity },
  { id: "imaging", title: "Exames de Imagem", icon: Camera },
  { id: "prescriptions", title: "Prescrições", icon: Pill },
  { id: "health-score", title: "Health Score", icon: Heart },
  { id: "alerts", title: "Alertas Inteligentes", icon: Bell },
  { id: "oracle", title: "Oráculo da Saúde", icon: Brain },
  { id: "dashboard", title: "Dashboard", icon: Layers },
  { id: "professionals", title: "Profissionais", icon: Stethoscope },
  { id: "appointments", title: "Consultas", icon: ClipboardList },
  { id: "sharing", title: "Compartilhamento", icon: Share2 },
  { id: "professional-portal", title: "Portal do Profissional", icon: UserCheck },
  { id: "orgs", title: "Organizações (Multi-tenant)", icon: Building2 },
  { id: "lgpd", title: "LGPD & Compliance", icon: Shield },
  { id: "api", title: "API REST & Webhooks", icon: Code2 },
  { id: "analytics", title: "Analytics Populacional", icon: BarChart3 },
  { id: "pricing", title: "Planos e Monetização", icon: CreditCard },
  { id: "architecture", title: "Arquitetura Técnica", icon: Server },
  { id: "database", title: "Banco de Dados", icon: Database },
  { id: "ai-models", title: "Modelos de IA", icon: Cpu },
  { id: "security", title: "Segurança", icon: Lock },
  { id: "integrations", title: "Integrações", icon: Globe },
];

export default function Docs() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("overview");

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-12">
          {/* Overview */}
          <DocSection id="overview" title="Visão Geral" icon={BookOpen}>
            <p>
              O <strong>HealthCenter</strong> é uma plataforma SaaS de gestão de saúde pessoal e corporativa que utiliza 
              inteligência artificial para transformar dados médicos brutos em inteligência acionável. O sistema suporta 
              desde uso individual até organizações multi-tenant (clínicas, hospitais e empresas de saúde ocupacional).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
              <StatCard icon={Sparkles} label="Funcionalidades" value="20+" />
              <StatCard icon={Database} label="Tabelas no BD" value="25+" />
              <StatCard icon={Cpu} label="Edge Functions" value="16" />
            </div>
            <h3 className="text-base font-semibold mt-6 mb-2 text-foreground">Módulos Principais</h3>
            <ul className="space-y-1 text-sm">
              <li>• <strong>Gestão Multipaciente</strong> — Perfis independentes com dados isolados</li>
              <li>• <strong>Exames Laboratoriais</strong> — Upload de PDF + extração por IA + gráficos de tendência</li>
              <li>• <strong>Exames de Imagem</strong> — Classificação automática + análise de laudos</li>
              <li>• <strong>Prescrições</strong> — Análise farmacêutica completa (interações, reações adversas)</li>
              <li>• <strong>Health Score</strong> — Índice 0-100 com breakdown por sistema orgânico</li>
              <li>• <strong>Alertas Inteligentes</strong> — Monitoramento contínuo de parâmetros</li>
              <li>• <strong>Oráculo da Saúde</strong> — Chat IA contextualizado com todo o histórico médico</li>
              <li>• <strong>Compartilhamento Seguro</strong> — Links temporários com escopo controlado</li>
              <li>• <strong>Portal do Profissional</strong> — Acesso médico autorizado com notas clínicas</li>
              <li>• <strong>Organizações</strong> — Multi-tenant com roles e branding customizável</li>
              <li>• <strong>LGPD/HIPAA</strong> — Compliance dashboard com audit trail</li>
              <li>• <strong>API REST</strong> — Integração com sistemas externos + webhooks</li>
              <li>• <strong>Analytics Populacional</strong> — Dados agregados e anonimizados</li>
            </ul>
          </DocSection>

          {/* Changelog */}
          <DocSection id="changelog" title="Histórico de Atualizações do Sistema (Changelog)" icon={TrendingUp}>
            <p>
              Registro completo de lançamentos, melhorias, correções e novas funcionalidades do <strong>MeuHub</strong> com data e hora exatas da atualização.
            </p>
            <div className="space-y-4 mt-4">
              {INITIAL_CHANGELOG.map((item) => (
                <div key={item.id} className="p-4 rounded-xl border border-border bg-card space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 font-mono text-xs">
                        {item.version}
                      </Badge>
                      <span className="font-semibold text-foreground text-sm">{item.title}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                      <span>🕒 {item.datetime}</span>
                      <span>• {item.author}</span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                  <div className="pt-2 border-t border-border/50">
                    <p className="text-[11px] font-semibold text-foreground mb-1">Principais alterações:</p>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {item.changes.map((change, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <ChevronRight className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                          <span>{change}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </DocSection>

          {/* Patients */}
          <DocSection id="patients" title="Gestão de Pacientes" icon={Users}>
            <p>
              O sistema suporta <strong>múltiplos perfis de pacientes</strong> por conta de usuário, cada um com dados 
              completamente isolados. O contexto global (<code>PatientContext</code>) garante que todos os dados 
              exibidos correspondam ao paciente ativo.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Dados do Paciente</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {["Nome completo", "Data de nascimento", "Sexo", "Tipo sanguíneo", "Alergias", "Condições crônicas", "Contato de emergência", "Foto de avatar", "Anotações livres"].map(f => (
                <div key={f} className="flex items-center gap-2 py-1 px-2 rounded bg-muted/50">
                  <ChevronRight className="h-3 w-3 text-primary" /><span>{f}</span>
                </div>
              ))}
            </div>
            <TechNote>
              <strong>Tabela:</strong> <code>patients</code> — <code>user_id</code> vincula ao dono da conta. 
              Avatar armazenado no bucket <code>health-files</code> (Storage privado). 
              RLS garante isolamento por <code>auth.uid()</code>.
            </TechNote>
          </DocSection>

          {/* Lab Exams */}
          <DocSection id="lab-exams" title="Exames Laboratoriais" icon={Activity}>
            <p>
              Upload de PDFs de exames de sangue com <strong>extração automática por IA</strong> de parâmetros, 
              valores, unidades e intervalos de referência.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Pipeline de Processamento</h3>
            <ol className="list-decimal list-inside space-y-1 text-sm">
              <li>Upload do PDF para o bucket <code>health-files</code></li>
              <li>Edge Function <code>analyze-lab-exam</code> envia o arquivo para a IA</li>
              <li>Extração estruturada via tool calling (nome, valor, unidade, ref. min/max, status)</li>
              <li>Normalização de nomes via <code>labParameterNormalization.ts</code> (150+ regex patterns)</li>
              <li>Inserção em <code>lab_results</code> vinculados ao <code>lab_exams</code></li>
            </ol>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Visualização</h3>
            <ul className="text-sm space-y-1">
              <li>• Cards agrupados por área clínica (Bioquímicos, Hematológicos, Hormonais, etc.)</li>
              <li>• Gráfico <code>ComposedChart</code> com barras + linha de tendência (regressão linear)</li>
              <li>• <code>ReferenceArea</code> sombreada para faixas de referência</li>
              <li>• Suporte a exames estratificados (curva glicêmica) com gráfico multi-série</li>
              <li>• Codificação por cores: verde (normal), amarelo (limítrofe), vermelho (alterado)</li>
            </ul>
            <TechNote>
              <strong>Tabelas:</strong> <code>lab_exams</code>, <code>lab_results</code>, <code>exam_files</code><br />
              <strong>Edge Function:</strong> <code>analyze-lab-exam</code><br />
              <strong>Modelo IA:</strong> Gemini (via Lovable AI Gateway)<br />
              <strong>Extração:</strong> Tool calling com schema estruturado para garantir precisão
            </TechNote>
          </DocSection>

          {/* Imaging */}
          <DocSection id="imaging" title="Exames de Imagem" icon={Camera}>
            <p>
              Sistema de laudos de exames de imagem com <strong>classificação automática rigorosa</strong> por modalidade 
              e região corporal.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Modalidades Suportadas</h3>
            <div className="flex flex-wrap gap-1.5">
              {["Raio-X", "Ultrassom", "Tomografia", "Ressonância", "Mamografia", "Densitometria", "Ecocardiograma", "Endoscopia", "Colonoscopia", "Cintilografia", "PET-CT", "Angiografia"].map(m => (
                <Badge key={m} variant="secondary" className="text-xs">{m}</Badge>
              ))}
            </div>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Classificação</h3>
            <p className="text-sm">
              A Edge Function <code>analyze-imaging-exam</code> analisa o título/laudo e classifica automaticamente 
              a modalidade e região corporal usando padrões clínicos rigorosos, evitando a categoria genérica "Outro".
            </p>
            <TechNote>
              <strong>Tabela:</strong> <code>imaging_exams</code> (modality, body_region, ai_findings)<br />
              <strong>Edge Function:</strong> <code>analyze-imaging-exam</code><br />
              <strong>Campos IA:</strong> <code>ai_findings</code> (JSON com achados estruturados)
            </TechNote>
          </DocSection>

          {/* Prescriptions */}
          <DocSection id="prescriptions" title="Prescrições" icon={Pill}>
            <p>
              Análise farmacêutica completa de prescrições médicas com <strong>rigor clínico</strong> na identificação 
              de riscos e interações.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Análise de IA Inclui</h3>
            <ul className="text-sm space-y-1">
              <li>• <strong>Medicamentos:</strong> Nome comercial, princípio ativo, dosagem, frequência, duração</li>
              <li>• <strong>Interações Medicamentosas:</strong> Graduação de gravidade (leve, moderada, grave)</li>
              <li>• <strong>Reações Adversas:</strong> Efeitos colaterais mais comuns de cada medicamento</li>
              <li>• <strong>Validade da Receita:</strong> Data limite para compra dos medicamentos</li>
              <li>• <strong>Contraindicações:</strong> Alertas baseados no perfil do paciente (alergias, condições)</li>
            </ul>
            <TechNote>
              <strong>Tabelas:</strong> <code>prescriptions</code> (ai_analysis JSON), <code>prescription_items</code><br />
              <strong>Edge Function:</strong> <code>analyze-prescription</code><br />
              <strong>Modelo IA:</strong> Gemini com prompt farmacêutico especializado
            </TechNote>
          </DocSection>

          {/* Health Score */}
          <DocSection id="health-score" title="Health Score" icon={Heart}>
            <p>
              Índice numérico de <strong>0 a 100</strong> que quantifica o estado de saúde geral do paciente, 
              calculado por IA com base em todos os dados clínicos disponíveis.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Categorias de Avaliação</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {["Cardiovascular", "Metabólico", "Renal", "Hepático", "Hematológico", "Hormonal", "Imunológico", "Nutricional"].map(c => (
                <div key={c} className="text-center p-2 rounded bg-muted/50 text-sm font-medium text-foreground">{c}</div>
              ))}
            </div>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Cálculo</h3>
            <p className="text-sm">
              A Edge Function <code>calculate-health-score</code> consolida exames laboratoriais recentes, 
              prescrições ativas, condições crônicas e histórico de alertas para gerar o score geral e 
              sub-scores por categoria. O score é armazenado com timestamp para acompanhamento temporal.
            </p>
            <TechNote>
              <strong>Tabela:</strong> <code>health_scores</code> (overall_score + 8 sub-scores + details JSON)<br />
              <strong>Edge Function:</strong> <code>calculate-health-score</code><br />
              <strong>Visualização:</strong> Gauge circular + radar chart + gráfico de evolução temporal
            </TechNote>
          </DocSection>

          {/* Alerts */}
          <DocSection id="alerts" title="Alertas Inteligentes" icon={Bell}>
            <p>
              Motor de monitoramento contínuo que detecta automaticamente situações que requerem atenção 
              médica ou ação do paciente.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Tipos de Alerta</h3>
            <div className="space-y-2 text-sm">
              <AlertType severity="high" title="Parâmetro Crítico" desc="Valor laboratorial fora da faixa de referência com risco clínico" />
              <AlertType severity="medium" title="Tendência Negativa" desc="3+ medições consecutivas com piora progressiva" />
              <AlertType severity="low" title="Exame Vencido" desc="Exame periódico com prazo expirado (mamografia, HbA1c, etc.)" />
              <AlertType severity="medium" title="Prescrição Expirada" desc="Prescrição com data de validade próxima ou ultrapassada" />
              <AlertType severity="low" title="Retorno Pendente" desc="Consulta de retorno não agendada após período recomendado" />
            </div>
            <TechNote>
              <strong>Tabela:</strong> <code>health_alerts</code> (severity, alert_type, is_read, is_dismissed)<br />
              <strong>Edge Function:</strong> <code>health-alerts</code><br />
              <strong>Trigger:</strong> Chamada automática após análise de exames ou cálculo de score
            </TechNote>
          </DocSection>

          {/* Oracle */}
          <DocSection id="oracle" title="Oráculo da Saúde" icon={Brain}>
            <p>
              Assistente de chat com IA integrado ao HealthCenter que responde perguntas em linguagem natural 
              sobre o histórico médico completo do paciente.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Dados Contextuais</h3>
            <ul className="text-sm space-y-1">
              <li>• Exames laboratoriais (todos os parâmetros e valores)</li>
              <li>• Laudos de exames de imagem</li>
              <li>• Prescrições e medicamentos ativos</li>
              <li>• Consultas e profissionais</li>
              <li>• Dados cadastrais do paciente (alergias, condições crônicas)</li>
              <li>• Health Score e alertas ativos</li>
            </ul>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Implementação</h3>
            <p className="text-sm">
              Interface flutuante expansível com suporte a <strong>streaming SSE</strong> (Server-Sent Events) 
              para renderização token-por-token. Inclui botões de consulta rápida para perguntas frequentes.
            </p>
            <TechNote>
              <strong>Edge Function:</strong> <code>health-chat</code> (streaming)<br />
              <strong>Modelo:</strong> Gemini via Lovable AI Gateway<br />
              <strong>Streaming:</strong> SSE com parsing linha-a-linha
            </TechNote>
          </DocSection>

          {/* Dashboard */}
          <DocSection id="dashboard" title="Dashboard" icon={Layers}>
            <p>
              Painel centralizado que apresenta uma visão consolidada do estado de saúde do paciente.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Componentes</h3>
            <ul className="text-sm space-y-1">
              <li>• <strong>Health Avatar:</strong> Representação visual interativa do corpo com indicadores de status</li>
              <li>• <strong>Health Score:</strong> Gauge circular com score geral e breakdown por sistema</li>
              <li>• <strong>Resumo Geral:</strong> Gerado por IA consolidando todo o histórico</li>
              <li>• <strong>Alertas Ativos:</strong> Cards com problemas detectados e nível de gravidade</li>
              <li>• <strong>Recomendações:</strong> Sugestões curativas e preventivas categorizadas por estilo de vida, medicação e dieta</li>
            </ul>
            <TechNote>
              <strong>Edge Function:</strong> <code>health-summary</code> (gera resumo consolidado)<br />
              <strong>Componentes:</strong> <code>HealthDashboard</code>, <code>HealthAvatar</code>, <code>HealthScore</code>, <code>HealthAlerts</code>
            </TechNote>
          </DocSection>

          {/* Professionals */}
          <DocSection id="professionals" title="Profissionais de Saúde" icon={Stethoscope}>
            <p>
              Cadastro de profissionais de saúde vinculados ao paciente com validação de duplicatas.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Dados</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {["Nome completo", "Especialidade", "CRM/CRO", "Telefone", "E-mail", "Clínica/Hospital", "Endereço"].map(f => (
                <div key={f} className="flex items-center gap-2 py-1 px-2 rounded bg-muted/50">
                  <ChevronRight className="h-3 w-3 text-primary" /><span>{f}</span>
                </div>
              ))}
            </div>
            <TechNote>
              <strong>Tabela:</strong> <code>health_professionals</code> — Filtros por nome e especialidade. 
              Validação de nomes duplicados no cadastro.
            </TechNote>
          </DocSection>

          {/* Appointments */}
          <DocSection id="appointments" title="Consultas" icon={ClipboardList}>
            <p>
              Gestão de consultas com vinculação a profissionais e exames solicitados.
            </p>
            <ul className="text-sm space-y-1 mt-2">
              <li>• Agendamento com data/hora, profissional e clínica</li>
              <li>• Queixa principal e anotações</li>
              <li>• Status: agendada, realizada, cancelada</li>
              <li>• Vinculação de exames solicitados na consulta</li>
            </ul>
            <TechNote>
              <strong>Tabelas:</strong> <code>appointments</code>, <code>appointment_exams</code><br />
              <strong>Relações:</strong> FK para <code>patients</code>, <code>health_professionals</code>
            </TechNote>
          </DocSection>

          {/* Sharing */}
          <DocSection id="sharing" title="Compartilhamento Seguro" icon={Share2}>
            <p>
              Sistema de links temporários para compartilhar dados médicos com profissionais de saúde.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Funcionalidades</h3>
            <ul className="text-sm space-y-1">
              <li>• <strong>Link com validade:</strong> 24h, 7 dias, 30 dias ou personalizado</li>
              <li>• <strong>Escopo granular:</strong> Apenas exames, prescrições, imagens ou tudo</li>
              <li>• <strong>Limite de visualizações:</strong> Número máximo de acessos configurável</li>
              <li>• <strong>Token seguro:</strong> 32 bytes gerados criptograficamente</li>
              <li>• <strong>Audit trail:</strong> Cada acesso é registrado em <code>access_logs</code></li>
            </ul>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Relatório PDF Inteligente</h3>
            <p className="text-sm">
              Geração de relatório consolidado por IA para compartilhar com médicos antes da consulta. 
              Inclui QR code com link de acesso temporário.
            </p>
            <TechNote>
              <strong>Tabelas:</strong> <code>share_links</code> (token, expires_at, scope, max_views), <code>access_logs</code><br />
              <strong>Edge Function:</strong> <code>shared-patient-data</code>, <code>generate-health-report</code><br />
              <strong>Página pública:</strong> <code>/shared/:token</code>
            </TechNote>
          </DocSection>

          {/* Professional Portal */}
          <DocSection id="professional-portal" title="Portal do Profissional" icon={UserCheck}>
            <p>
              Interface dedicada para profissionais de saúde visualizarem dados de pacientes que concederam acesso.
            </p>
            <ul className="text-sm space-y-1 mt-2">
              <li>• Visualização read-only dos dados autorizados</li>
              <li>• Anotações clínicas privadas (não visíveis ao paciente)</li>
              <li>• Controle de acesso via tabela <code>professional_patient_access</code></li>
              <li>• Função <code>professional_has_access()</code> (SECURITY DEFINER) para RLS</li>
            </ul>
            <TechNote>
              <strong>Tabelas:</strong> <code>professional_patient_access</code> (scope, is_active), <code>professional_notes</code><br />
              <strong>Rota:</strong> <code>/professional</code><br />
              <strong>RLS:</strong> Políticas com <code>professional_has_access()</code> em todas as tabelas clínicas
            </TechNote>
          </DocSection>

          {/* Organizations */}
          <DocSection id="orgs" title="Organizações (Multi-tenant)" icon={Building2}>
            <p>
              Modelo multi-tenant para clínicas, hospitais e empresas de saúde ocupacional.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Estrutura</h3>
            <pre className="bg-muted p-3 rounded text-xs font-mono overflow-x-auto text-foreground">
{`Organização
├── Owner (criador)
├── Admin (gestão de membros)
├── Professional (acesso clínico)
└── Member (acesso básico)`}
            </pre>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Funcionalidades</h3>
            <ul className="text-sm space-y-1">
              <li>• Branding customizável (logo, cor primária) — White-label</li>
              <li>• Limites configuráveis (máx. pacientes, máx. membros)</li>
              <li>• Planos: Clínica, Enterprise, White-Label</li>
              <li>• Convite de membros por e-mail</li>
            </ul>
            <TechNote>
              <strong>Tabelas:</strong> <code>organizations</code>, <code>org_members</code><br />
              <strong>Enum:</strong> <code>org_role</code> (owner, admin, professional, member)<br />
              <strong>Funções:</strong> <code>is_org_member()</code>, <code>get_org_role()</code> (SECURITY DEFINER)<br />
              <strong>Rota:</strong> <code>/org</code>
            </TechNote>
          </DocSection>

          {/* LGPD */}
          <DocSection id="lgpd" title="LGPD & Compliance" icon={Shield}>
            <p>
              Dashboard de conformidade com a Lei Geral de Proteção de Dados e padrões internacionais (HIPAA).
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Funcionalidades</h3>
            <ul className="text-sm space-y-1">
              <li>• <strong>Consentimentos:</strong> Registro e revogação de consentimentos por tipo (processamento, compartilhamento, IA, marketing, pesquisa)</li>
              <li>• <strong>Audit Trail:</strong> Log completo de todos os acessos a dados sensíveis</li>
              <li>• <strong>Portabilidade:</strong> Exportação completa de dados do paciente (JSON)</li>
              <li>• <strong>Direito ao Esquecimento:</strong> Solicitação de exclusão de dados</li>
            </ul>
            <TechNote>
              <strong>Tabelas:</strong> <code>consent_records</code>, <code>data_export_requests</code>, <code>access_logs</code><br />
              <strong>Rota:</strong> <code>/lgpd</code>
            </TechNote>
          </DocSection>

          {/* API */}
          <DocSection id="api" title="API REST & Webhooks" icon={Code2}>
            <p>
              API REST documentada para integração com prontuários eletrônicos (PEP) e sistemas externos.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Autenticação</h3>
            <pre className="bg-muted p-3 rounded text-xs font-mono text-foreground">
              Authorization: Bearer hc_sua_chave_api
            </pre>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Endpoints</h3>
            <div className="space-y-1 text-sm">
              {[
                { m: "GET", p: "/patients", d: "Listar pacientes" },
                { m: "GET", p: "/patients/:id", d: "Detalhes do paciente" },
                { m: "GET", p: "/patients/:id/exams", d: "Exames laboratoriais e de imagem" },
                { m: "GET", p: "/patients/:id/prescriptions", d: "Prescrições e medicamentos" },
                { m: "GET", p: "/patients/:id/health-score", d: "Health Score atual" },
                { m: "POST", p: "/patients", d: "Criar paciente" },
                { m: "GET", p: "/alerts", d: "Alertas ativos" },
              ].map((ep, i) => (
                <div key={i} className="flex items-center gap-3 py-1.5 px-3 rounded bg-muted/50">
                  <Badge variant={ep.m === "GET" ? "secondary" : "default"} className="text-[10px] w-12 justify-center">{ep.m}</Badge>
                  <code className="font-mono text-xs text-foreground">{ep.p}</code>
                  <span className="text-muted-foreground text-xs ml-auto">{ep.d}</span>
                </div>
              ))}
            </div>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Webhooks</h3>
            <p className="text-sm">
              Eventos disponíveis: <code>patient.created</code>, <code>patient.updated</code>, <code>exam.created</code>, 
              <code>exam.analyzed</code>, <code>prescription.created</code>, <code>alert.created</code>, <code>health_score.calculated</code>
            </p>
            <TechNote>
              <strong>Tabelas:</strong> <code>api_keys</code> (key_hash SHA-256), <code>webhooks</code>, <code>webhook_logs</code><br />
              <strong>Edge Function:</strong> <code>api</code> (REST router com autenticação por chave)<br />
              <strong>Segurança:</strong> Hash SHA-256 da chave (nunca armazenada em texto plano)<br />
              <strong>Rota:</strong> <code>/api-docs</code>
            </TechNote>
          </DocSection>

          {/* Analytics */}
          <DocSection id="analytics" title="Analytics Populacional" icon={BarChart3}>
            <p>
              Dashboard com dados agregados e anonimizados para gestores de organizações.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Métricas</h3>
            <ul className="text-sm space-y-1">
              <li>• Distribuição por idade e sexo</li>
              <li>• Condições crônicas mais frequentes</li>
              <li>• Health Score médio da organização</li>
              <li>• Alertas por gravidade</li>
              <li>• Evolução temporal (score e número de pacientes)</li>
            </ul>
            <TechNote>
              <strong>Tabela:</strong> <code>population_analytics</code> (org_id, period_start/end, JSON fields)<br />
              <strong>Gráficos:</strong> BarChart, PieChart, LineChart (Recharts)<br />
              <strong>Rota:</strong> <code>/analytics</code>
            </TechNote>
          </DocSection>

          {/* Pricing */}
          <DocSection id="pricing" title="Planos e Monetização" icon={CreditCard}>
            <p>
              Integração com Stripe para gestão de assinaturas recorrentes.
            </p>
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-sm border border-border rounded">
                <thead className="bg-muted">
                  <tr>
                    <th className="px-3 py-2 text-left text-foreground">Plano</th>
                    <th className="px-3 py-2 text-left text-foreground">Preço</th>
                    <th className="px-3 py-2 text-left text-foreground">Pacientes</th>
                    <th className="px-3 py-2 text-left text-foreground">Profissionais</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-border"><td className="px-3 py-2">Pessoal</td><td className="px-3 py-2">Grátis</td><td className="px-3 py-2">1</td><td className="px-3 py-2">—</td></tr>
                  <tr className="border-t border-border bg-muted/30"><td className="px-3 py-2 font-medium text-foreground">Clínica</td><td className="px-3 py-2">R$ 199/mês</td><td className="px-3 py-2">50</td><td className="px-3 py-2">3</td></tr>
                  <tr className="border-t border-border"><td className="px-3 py-2 font-medium text-foreground">Enterprise</td><td className="px-3 py-2">R$ 999/mês</td><td className="px-3 py-2">Ilimitado</td><td className="px-3 py-2">Ilimitado</td></tr>
                  <tr className="border-t border-border bg-muted/30"><td className="px-3 py-2">White-Label</td><td className="px-3 py-2">Sob consulta</td><td className="px-3 py-2">Ilimitado</td><td className="px-3 py-2">Ilimitado</td></tr>
                </tbody>
              </table>
            </div>
            <TechNote>
              <strong>Stripe Products:</strong> <code>prod_UBmWGMN4ZOUo6T</code> (Clínica), <code>prod_UBmW0MKPp6yw4F</code> (Enterprise)<br />
              <strong>Edge Functions:</strong> <code>create-checkout</code>, <code>check-subscription</code>, <code>customer-portal</code><br />
              <strong>Secret:</strong> <code>STRIPE_SECRET_KEY</code><br />
              <strong>Rota:</strong> <code>/pricing</code>
            </TechNote>
          </DocSection>

          {/* Architecture */}
          <DocSection id="architecture" title="Arquitetura Técnica" icon={Server}>
            <h3 className="text-base font-semibold mb-2 text-foreground">Stack Tecnológico</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="font-semibold text-foreground mb-1">Frontend</p>
                <ul className="space-y-0.5 text-muted-foreground">
                  <li>• React 18 + TypeScript</li>
                  <li>• Vite (build tool)</li>
                  <li>• Tailwind CSS + shadcn/ui</li>
                  <li>• Framer Motion (animações)</li>
                  <li>• Recharts (gráficos)</li>
                  <li>• React Router DOM v6</li>
                  <li>• TanStack React Query</li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-foreground mb-1">Backend</p>
                <ul className="space-y-0.5 text-muted-foreground">
                  <li>• Supabase (PostgreSQL)</li>
                  <li>• Supabase Edge Functions (Deno)</li>
                  <li>• Supabase Auth</li>
                  <li>• Supabase Storage</li>
                  <li>• Supabase RLS</li>
                  <li>• Lovable AI Gateway</li>
                  <li>• Stripe (pagamentos)</li>
                </ul>
              </div>
            </div>

            <h3 className="text-base font-semibold mt-6 mb-2 text-foreground">Edge Functions (16)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm">
              {[
                { name: "ai-assistant", desc: "Assistente IA geral" },
                { name: "analyze-lab-exam", desc: "Extração de parâmetros laboratoriais" },
                { name: "analyze-imaging-exam", desc: "Classificação de imagem" },
                { name: "analyze-prescription", desc: "Análise farmacêutica" },
                { name: "calculate-health-score", desc: "Cálculo do Health Score" },
                { name: "health-summary", desc: "Resumo consolidado" },
                { name: "health-chat", desc: "Oráculo (streaming)" },
                { name: "health-alerts", desc: "Motor de alertas" },
                { name: "generate-health-report", desc: "Relatório PDF" },
                { name: "shared-patient-data", desc: "Dados compartilhados" },
                { name: "generate-blog-post", desc: "Blog automático" },
                { name: "connect-ideas", desc: "Conexão de ideias" },
                { name: "create-checkout", desc: "Stripe checkout" },
                { name: "check-subscription", desc: "Verificação de plano" },
                { name: "customer-portal", desc: "Portal Stripe" },
                { name: "api", desc: "REST API pública" },
              ].map(fn => (
                <div key={fn.name} className="flex items-center gap-2 py-1 px-2 rounded bg-muted/50">
                  <code className="text-xs font-mono text-primary">{fn.name}</code>
                  <span className="text-muted-foreground text-xs">— {fn.desc}</span>
                </div>
              ))}
            </div>
          </DocSection>

          {/* Database */}
          <DocSection id="database" title="Banco de Dados" icon={Database}>
            <p>PostgreSQL gerenciado pelo Supabase com Row-Level Security (RLS) em todas as tabelas.</p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Tabelas Principais</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm">
              {[
                { t: "patients", d: "Perfis de pacientes" },
                { t: "lab_exams", d: "Exames laboratoriais" },
                { t: "lab_results", d: "Resultados individuais" },
                { t: "imaging_exams", d: "Exames de imagem" },
                { t: "prescriptions", d: "Prescrições médicas" },
                { t: "prescription_items", d: "Itens da prescrição" },
                { t: "health_professionals", d: "Profissionais de saúde" },
                { t: "appointments", d: "Consultas" },
                { t: "health_scores", d: "Health Scores históricos" },
                { t: "health_alerts", d: "Alertas inteligentes" },
                { t: "exam_files", d: "Arquivos de exames" },
                { t: "share_links", d: "Links de compartilhamento" },
                { t: "access_logs", d: "Logs de auditoria" },
                { t: "organizations", d: "Organizações" },
                { t: "org_members", d: "Membros das organizações" },
                { t: "professional_patient_access", d: "Permissões profissionais" },
                { t: "professional_notes", d: "Notas clínicas privadas" },
                { t: "consent_records", d: "Consentimentos LGPD" },
                { t: "data_export_requests", d: "Solicitações de exportação" },
                { t: "api_keys", d: "Chaves de API" },
                { t: "webhooks", d: "Configurações de webhook" },
                { t: "webhook_logs", d: "Logs de webhook" },
                { t: "population_analytics", d: "Analytics populacional" },
                { t: "profiles", d: "Perfis de usuário" },
                { t: "user_roles", d: "Roles de acesso" },
              ].map(item => (
                <div key={item.t} className="flex items-center gap-2 py-1 px-2 rounded bg-muted/50">
                  <code className="text-xs font-mono text-primary">{item.t}</code>
                  <span className="text-muted-foreground text-xs">— {item.d}</span>
                </div>
              ))}
            </div>

            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Funções de Segurança (SECURITY DEFINER)</h3>
            <ul className="text-sm space-y-1">
              <li>• <code>has_role(user_id, role)</code> — Verifica role do usuário (admin/user)</li>
              <li>• <code>is_org_member(user_id, org_id)</code> — Verifica pertencimento à organização</li>
              <li>• <code>get_org_role(user_id, org_id)</code> — Retorna role na organização</li>
              <li>• <code>professional_has_access(prof_id, patient_id)</code> — Verifica acesso profissional</li>
              <li>• <code>assign_first_admin(user_id)</code> — Bootstrap do primeiro admin</li>
            </ul>

            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Enums</h3>
            <ul className="text-sm space-y-1">
              <li>• <code>app_role</code>: admin, user</li>
              <li>• <code>org_role</code>: owner, admin, professional, member</li>
            </ul>
          </DocSection>

          {/* AI Models */}
          <DocSection id="ai-models" title="Modelos de IA" icon={Cpu}>
            <p>
              Todas as chamadas de IA passam pelo <strong>Lovable AI Gateway</strong>, que fornece acesso 
              aos modelos Google Gemini e OpenAI GPT-5.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Gateway</h3>
            <pre className="bg-muted p-3 rounded text-xs font-mono text-foreground">
              https://ai.gateway.lovable.dev/v1/chat/completions
            </pre>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Modelo Padrão</h3>
            <p className="text-sm">
              <code>google/gemini-3-flash-preview</code> — Equilibrio entre velocidade e capacidade para tarefas de 
              extração de dados médicos e análise clínica.
            </p>
            <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">Uso por Edge Function</h3>
            <div className="text-sm space-y-1">
              <div className="py-1 px-2 rounded bg-muted/50"><code>analyze-lab-exam</code> — Tool calling para extração estruturada</div>
              <div className="py-1 px-2 rounded bg-muted/50"><code>analyze-imaging-exam</code> — Classificação e análise de achados</div>
              <div className="py-1 px-2 rounded bg-muted/50"><code>analyze-prescription</code> — Análise farmacêutica completa</div>
              <div className="py-1 px-2 rounded bg-muted/50"><code>calculate-health-score</code> — Scoring com reasoning</div>
              <div className="py-1 px-2 rounded bg-muted/50"><code>health-summary</code> — Resumo clínico consolidado</div>
              <div className="py-1 px-2 rounded bg-muted/50"><code>health-chat</code> — Chat streaming (SSE)</div>
              <div className="py-1 px-2 rounded bg-muted/50"><code>health-alerts</code> — Detecção de padrões anormais</div>
            </div>
            <TechNote>
              <strong>Autenticação:</strong> <code>LOVABLE_API_KEY</code> (auto-provisionada, nunca exposta ao frontend)<br />
              <strong>Rate Limits:</strong> Por workspace, com fallback para 429/402<br />
              <strong>Custo:</strong> Baseado em usage, com free tier incluso
            </TechNote>
          </DocSection>

          {/* Security */}
          <DocSection id="security" title="Segurança" icon={Lock}>
            <h3 className="text-base font-semibold mb-2 text-foreground">Camadas de Proteção</h3>
            <ul className="text-sm space-y-2">
              <li className="flex gap-2">
                <Shield className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div><strong>RLS (Row-Level Security):</strong> Todas as tabelas possuem políticas de acesso baseadas em <code>auth.uid()</code>. Dados de pacientes nunca são acessíveis sem autenticação.</div>
              </li>
              <li className="flex gap-2">
                <Lock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div><strong>SECURITY DEFINER:</strong> Funções de verificação de role executam com privilégios do owner, evitando recursão em políticas RLS.</div>
              </li>
              <li className="flex gap-2">
                <Key className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div><strong>API Keys:</strong> Chaves armazenadas como hash SHA-256 (nunca em texto plano). Suporte a escopos (read/write) e expiração.</div>
              </li>
              <li className="flex gap-2">
                <Eye className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div><strong>Audit Trail:</strong> Todos os acessos a dados de pacientes são registrados com IP, user agent e timestamp.</div>
              </li>
              <li className="flex gap-2">
                <Upload className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div><strong>Storage Privado:</strong> Bucket <code>health-files</code> configurado como privado. Acesso apenas via URLs assinadas.</div>
              </li>
            </ul>
          </DocSection>

          {/* Integrations */}
          <DocSection id="integrations" title="Integrações" icon={Globe}>
            <h3 className="text-base font-semibold mb-2 text-foreground">Serviços Conectados</h3>
            <div className="space-y-3 text-sm">
              <IntegrationCard name="Supabase" desc="PostgreSQL, Auth, Storage, Edge Functions, RLS" id="slmnpcabhjsqithkmkxn" />
              <IntegrationCard name="Lovable AI Gateway" desc="Google Gemini / OpenAI GPT-5 para processamento de IA médica" />
              <IntegrationCard name="Stripe" desc="Pagamentos recorrentes, checkout, portal do cliente" />
            </div>

            <h3 className="text-base font-semibold mt-6 mb-2 text-foreground">Secrets Configurados</h3>
            <div className="grid grid-cols-2 gap-1 text-sm">
              {["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "LOVABLE_API_KEY", "STRIPE_SECRET_KEY", "HUB_METRICS_KEY"].map(s => (
                <div key={s} className="flex items-center gap-2 py-1 px-2 rounded bg-muted/50">
                  <Lock className="h-3 w-3 text-muted-foreground" />
                  <code className="text-xs font-mono text-foreground">{s}</code>
                </div>
              ))}
            </div>

            <h3 className="text-base font-semibold mt-6 mb-2 text-foreground">Storage Buckets</h3>
            <ul className="text-sm space-y-1">
              <li>• <code>health-files</code> — Privado (PDFs de exames, prescrições, avatares)</li>
              <li>• <code>blog-covers</code> — Público (imagens de capa do blog)</li>
            </ul>
          </DocSection>

          {/* Footer */}
          <div className="border-t border-border pt-8 text-center text-sm text-muted-foreground">
            <p>HealthCenter — Documentação Técnica v3.0</p>
            <p className="text-xs mt-1">Última atualização: {new Date().toLocaleDateString("pt-BR")}</p>
          </div>
    </div>
  );
}

// Helper Components
function DocSection({ id, title, icon: Icon, children }: { id: string; title: string; icon: typeof Heart; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <div className="flex items-center gap-2 mb-4">
        <Icon className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold text-foreground">{title}</h2>
      </div>
      <div className="text-sm text-muted-foreground space-y-3">{children}</div>
    </section>
  );
}

function TechNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 p-3 rounded-lg border border-primary/20 bg-primary/5 text-xs text-foreground">
      <div className="flex items-center gap-1.5 mb-1.5 font-semibold text-primary">
        <Server className="h-3.5 w-3.5" />Implementação Técnica
      </div>
      {children}
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: typeof Heart; label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <Icon className="h-8 w-8 text-primary" />
        <div>
          <p className="text-2xl font-bold text-foreground">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function AlertType({ severity, title, desc }: { severity: string; title: string; desc: string }) {
  const colors = { high: "bg-destructive/10 text-destructive", medium: "bg-amber-500/10 text-amber-600", low: "bg-green-500/10 text-green-600" };
  return (
    <div className="flex items-start gap-2 py-1.5 px-3 rounded bg-muted/50">
      <Badge variant="outline" className={`text-[9px] shrink-0 mt-0.5 ${colors[severity as keyof typeof colors]}`}>
        {severity === "high" ? "ALTO" : severity === "medium" ? "MÉDIO" : "BAIXO"}
      </Badge>
      <div>
        <p className="font-medium text-foreground">{title}</p>
        <p className="text-muted-foreground text-xs">{desc}</p>
      </div>
    </div>
  );
}

function IntegrationCard({ name, desc, id }: { name: string; desc: string; id?: string }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
      <Globe className="h-5 w-5 text-primary shrink-0" />
      <div>
        <p className="font-medium text-foreground">{name}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
        {id && <code className="text-[10px] font-mono text-muted-foreground">Project ID: {id}</code>}
      </div>
    </div>
  );
}
