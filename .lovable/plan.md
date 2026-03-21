

# Plano: Segmentação de Planos por Tipo de Empresa + Funcionalidades Específicas

## Como funciona o cadastro de profissionais hoje

Os "profissionais" são registros de contato (nome, CRM, especialidade, telefone, clínica) cadastrados pelo próprio usuário na tabela `health_professionals`. Eles não são usuários do sistema — são referências para vincular exames, prescrições e consultas a um médico. O limite "3 profissionais" no plano Clínica restringe quantos desses registros o usuário pode criar.

Isso é diferente do **Portal do Profissional**, onde um médico real (com conta no sistema) recebe acesso a dados de pacientes via `professional_patient_access`.

## Reestruturação dos Planos

Atualmente há 3 planos genéricos. A proposta é manter os 3 tiers de preço mas reorganizar as features em seções por segmento, tornando claro o valor para cada tipo de empresa:

```text
┌─────────────────────────────────────────────────────────────────┐
│  PESSOAL (Grátis)     │  CLÍNICA (R$199)    │  ENTERPRISE (R$999) │
│  Pessoas físicas      │  Clínicas/Consult.  │  Hospitais/Operad.  │
├───────────────────────┼─────────────────────┼─────────────────────┤
│  Funcionalidades      │  + Gestão Clínica   │  + Gestão Hospitalar│
│  básicas de saúde     │  + Equipe médica    │  + Analytics Pop.   │
│  pessoal              │  + Relatórios       │  + API/Webhooks     │
│                       │                     │  + LGPD/Compliance  │
│                       │                     │  + Multi-unidade    │
└───────────────────────┴─────────────────────┴─────────────────────┘
```

## Funcionalidades por segmento a desenvolver

### Seção "Clínicas e Consultórios" (Plano Clínica)
- **Agenda integrada**: Gestão de horários por profissional, com status de consulta (agendada, confirmada, realizada, cancelada)
- **Prontuário simplificado**: Histórico do paciente visível ao profissional com timeline de consultas, exames e prescrições
- **Fila de atendimento**: Painel de pacientes do dia com status (aguardando, em atendimento, finalizado)
- **Receituário digital**: Geração de receitas com modelo padronizado da clínica, incluindo logo e dados do profissional
- **Relatórios de produtividade**: Consultas por profissional, taxa de retorno, tempo médio de atendimento

### Seção "Hospitais" (Plano Enterprise)
- **Multi-unidade**: Gestão de múltiplas unidades/filiais dentro da mesma organização
- **Leitos e internações**: Controle de ocupação, admissão e alta
- **Centro cirúrgico**: Agendamento de procedimentos, equipe cirúrgica, materiais
- **Farmácia hospitalar**: Controle de dispensação vinculado a prescrições
- **Painel de indicadores**: Taxa de ocupação, tempo médio de internação, readmissões

### Seção "Operadoras" (Plano Enterprise)
- **Gestão de beneficiários**: Importação e gestão de carteira de vidas
- **Autorização TISS**: Fluxo de autorização de procedimentos com guias TISS integradas
- **Auditoria de contas**: Revisão de cobranças, glosas e recursos
- **Analytics populacional**: Perfil epidemiológico da carteira, custos por grupo de risco
- **Rede credenciada**: Gestão de prestadores, contratos e tabelas de remuneração

## Implementação técnica

### Fase 1 — Reestruturação da página de Planos
**Arquivo**: `src/pages/Pricing.tsx`
- Reorganizar os cards de planos com sub-seções visuais por segmento
- Cada plano terá categorias colapsáveis: "Saúde Pessoal", "Gestão Clínica", "Gestão Hospitalar", "Operadoras"
- Badges indicando "Disponível", "Em breve" para features futuras

### Fase 2 — Funcionalidades para Clínicas (prioridade)
**Arquivos novos**:
- `src/components/health/ClinicQueue.tsx` — Fila de atendimento do dia
- `src/components/health/ClinicAgenda.tsx` — Agenda por profissional com calendário
- `src/components/health/DigitalPrescription.tsx` — Geração de receituário digital com template

**Sidebar**: Adicionar seção "Gestão Clínica" no menu lateral (visível apenas para plano Clínica+)

### Fase 3 — Funcionalidades para Hospitais
**Arquivos novos**:
- `src/components/health/BedManagement.tsx` — Gestão de leitos
- `src/components/health/MultiUnit.tsx` — Seletor de unidades
- `src/components/health/HospitalDashboard.tsx` — Indicadores hospitalares

**Database**: Novas tabelas `hospital_units`, `beds`, `admissions`

### Fase 4 — Funcionalidades para Operadoras
**Arquivos novos**:
- `src/components/health/BeneficiaryManagement.tsx` — Gestão de carteira
- `src/components/health/TISSAuthorization.tsx` — Fluxo de autorização
- `src/components/health/AuditPanel.tsx` — Auditoria de contas médicas

**Database**: Novas tabelas `beneficiaries`, `tiss_authorizations`, `audit_records`, `provider_network`

## Ordem de execução sugerida

1. **Agora**: Reestruturar Pricing.tsx com as seções por segmento (visual)
2. **Próximo**: Implementar funcionalidades de clínica (agenda, fila, receituário)
3. **Depois**: Funcionalidades hospitalares (leitos, multi-unidade)
4. **Futuro**: Funcionalidades de operadoras (TISS autorização, auditoria)

## Arquivos impactados na Fase 1

| Arquivo | Ação |
|---|---|
| `src/pages/Pricing.tsx` | Reescrever com seções por segmento |
| `src/components/health/HealthLayout.tsx` | Adicionar seções condicionais na sidebar |
| `src/hooks/useSubscription.ts` | Adicionar flags para features de cada segmento |

