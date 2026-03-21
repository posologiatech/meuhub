

# Plano B2B — HealthCenter Enterprise

## Visão Estratégica

Transformar o HealthCenter de uma ferramenta pessoal em uma plataforma SaaS multi-tenant para clínicas, hospitais, operadoras de saúde e empresas de medicina ocupacional.

## Funcionalidades de Alto Impacto (ordenadas por valor de mercado)

### Tier 1 — Diferenciais Competitivos Únicos (IA como motor)

**1. Relatório Inteligente para o Médico (PDF/compartilhável)**
- Gerar um resumo consolidado do paciente com IA que o paciente compartilha com seu médico antes da consulta
- Inclui: histórico de exames alterados, tendências, medicamentos em uso, alergias, interações
- Formato profissional com QR code de acesso temporário
- *Valor B2B*: Reduz tempo de consulta em 30-40%, argumento forte para clínicas

**2. Alertas Inteligentes e Monitoramento Contínuo**
- Notificações automáticas quando um parâmetro laboratorial sai da faixa ou piora na tendência
- Lembretes de exames periódicos baseados no perfil (ex: mamografia anual, hemoglobina glicada trimestral para diabéticos)
- Alerta de vencimento de prescrições e necessidade de retorno
- *Valor B2B*: Reduz abandono de tratamento, aumenta retenção de pacientes

**3. Score de Saúde (Health Score)**
- Índice numérico (0-100) calculado por IA baseado em todos os dados do paciente
- Evolução temporal do score em gráfico
- Breakdown por categorias: cardiovascular, metabólico, renal, hepático, etc.
- *Valor B2B*: Gamificação da saúde, engajamento do usuário, KPI para empresas de saúde ocupacional

### Tier 2 — Funcionalidades Multi-tenant e Colaborativas

**4. Organizações e Times (Multi-tenant)**
- Modelo: Organização → Times → Usuários (admin, profissional, paciente)
- Cada organização tem sua base isolada de dados
- Painel admin da organização com métricas agregadas
- Branding customizável (logo, cores) por organização — white-label
- *Implementação*: Nova tabela `organizations`, `org_members`, `org_roles`; RLS por org_id

**5. Portal do Profissional de Saúde**
- Médicos/profissionais com login próprio podem ver pacientes que os autorizaram
- Visualização read-only dos dados do paciente com consentimento explícito
- Anotações privadas do profissional sobre o paciente
- *Implementação*: Tabela `patient_shares`, sistema de convites, role "professional"

**6. Compartilhamento Seguro de Dados (Link Temporário)**
- Paciente gera link com validade (24h, 7 dias) para compartilhar dados com qualquer médico
- Controle granular: compartilhar só exames de sangue, só prescrições, ou tudo
- Log de acessos para auditoria
- *Implementação*: Tabela `share_links` com token, expiração e escopo

### Tier 3 — Compliance e Escala

**7. LGPD/HIPAA Compliance Dashboard**
- Registro de consentimentos do paciente
- Log de todos os acessos a dados sensíveis (audit trail)
- Exportação completa de dados do paciente (portabilidade)
- Anonimização e exclusão sob demanda
- *Valor B2B*: Requisito obrigatório para vender para hospitais e operadoras

**8. API e Integrações**
- API REST documentada para integração com prontuários eletrônicos (PEP)
- Webhooks para sistemas externos
- Integração com padrões HL7/FHIR (interoperabilidade)
- *Valor B2B*: Permite integração com sistemas hospitalares existentes

**9. Relatórios Populacionais (Analytics B2B)**
- Dashboard para gestores com dados agregados e anonimizados
- Prevalência de condições, distribuição de parâmetros alterados
- Custos de saúde por departamento/equipe (medicina ocupacional)
- Exportação para BI

## Modelo de Assinatura Sugerido

```text
┌─────────────┬──────────────┬──────────────┬──────────────┐
│   Pessoal   │   Clínica    │  Enterprise  │  White-Label │
├─────────────┼──────────────┼──────────────┼──────────────┤
│ Grátis      │ R$199/mês    │ R$999/mês    │ Sob consulta │
│ 1 paciente  │ 50 pacientes │ Ilimitado    │ Ilimitado    │
│ IA básica   │ IA completa  │ IA + API     │ Tudo + marca │
│ —           │ 3 profis.    │ Ilimitado    │ Ilimitado    │
│ —           │ Compartilham.│ LGPD/Audit   │ Domínio próp.│
│ —           │ Relatórios   │ Analytics    │ Customização │
└─────────────┴──────────────┴──────────────┴──────────────┘
```

## Prioridade de Implementação (Roadmap)

**Fase 1 — MVP B2B (implementável agora)**
1. Health Score (alto impacto visual, diferencial de mercado)
2. Relatório PDF compartilhável para médicos
3. Compartilhamento por link temporário
4. Sistema de organizações multi-tenant

**Fase 2 — Tração**
5. Portal do profissional
6. Alertas inteligentes
7. Planos e Stripe integration

**Fase 3 — Enterprise**
8. LGPD compliance dashboard
9. API/Webhooks
10. Analytics populacional

## Arquivos a Criar/Modificar

- Migration: `organizations`, `org_members`, `share_links`, `access_logs`
- `src/components/health/HealthScore.tsx` — componente do score
- `src/components/health/ShareDialog.tsx` — compartilhamento
- `supabase/functions/generate-health-report/index.ts` — PDF com IA
- `supabase/functions/health-alerts/index.ts` — motor de alertas
- `src/pages/OrgAdmin.tsx` — painel da organização
- `src/pages/SharedView.tsx` — visualização pública temporária

## O que torna isso imbatível

O diferencial não é ter prontuário eletrônico (existem dezenas). O diferencial é a **IA integrada que transforma dados brutos em inteligência acionável**: score de saúde, tendências, alertas preventivos, relatórios inteligentes. Nenhuma plataforma brasileira combina upload de PDF + extração por IA + análise cruzada + recomendações personalizadas num pacote acessível para clínicas pequenas e médias.

