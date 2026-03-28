

## Reestruturação do HealthCenter - Plano Completo

### Visao Geral

Transformar o sistema de uma plataforma multi-perfil (Clinica/Profissional/Paciente) em uma plataforma 100% centrada no paciente, com dashboard principal sem sidebar, acesso por convite, sem monetizacao Stripe, e Portal Profissional como modulo de compartilhamento de dados.

### Mudancas Organizadas por Area

---

### 1. Remover Monetizacao (Stripe e Planos)

- **`useSubscription.ts`**: Simplificar para sempre retornar todas as features desbloqueadas (sem limites). Remover chamada ao `check-subscription`.
- **`Pricing.tsx`**: Remover pagina ou substituir por pagina simples "Em breve".
- **Sidebar**: Remover link "Planos".
- **Nao deletar** as Edge Functions (`create-checkout`, `check-subscription`, `customer-portal`) para nao quebrar deploys, apenas parar de chama-las.
- **Stripe products/prices**: Mantidos no Stripe (nao ha tool para deletar products).

---

### 2. Admin: srfernandesaraujo@gmail.com como Admin Completo

- Esse email ja e o `clinic_admin` e proprietario. Verificar que `user_roles` ja tem role `admin` atribuida (via `assign_first_admin`). Se necessario, o trigger `auto_assign_user_type` ja cobre isso.
- Garantir que o `adminNav` no layout mostre para esse usuario (ja funciona via `isAdmin`).

---

### 3. Entrada Apenas por Convite

- **`Login.tsx`**: Modificar o formulario de registro para exigir um token de convite. Sem convite valido, nao permitir criar conta.
- **Registro**: Antes de `signUp`, verificar se existe um `org_invites` com o email do usuario. Se nao existir, bloquear com mensagem "Acesso apenas por convite".

---

### 4. Remover Modulos de Organizacao

- **Remover da sidebar**: "Gestao de Equipe" e "Analytics" (secao Organizacao).
- **Remover rotas**: `/health/org-admin` e `/health/analytics` (PopulationAnalytics).
- **Remover da sidebar**: Secoes "Gestao Clinica", "Hospitalar" e "Operadoras" (eram B2B).
- Manter os arquivos mas remover as rotas e links.

---

### 5. Portal Profissional como Modulo de Compartilhamento

- O `ProfessionalPortal` ja permite que profissionais com acesso vejam dados do paciente. Renomear na UI para "Acesso Profissional" e mante-lo como rota `/health/professional`.
- Integrar o `PatientAccessManager` (ja no dashboard) como forma principal de gerenciar quem tem acesso.

---

### 6. Nome do Paciente no Header (em vez de "Clinica Posologia")

- No header da sidebar (e no novo dashboard), exibir o nome do paciente logado (`userProfile.display_name` ou `selectedPatient.full_name`) em vez do nome da organizacao.
- Remover toda logica B2B/org do header.

---

### 7. Remover Triagem do Fluxo Principal

- Remover "Triagem" da `healthNav` na sidebar.
- Remover o CTA de triagem do `HealthDashboard`.
- Manter a rota acessivel mas nao como item de navegacao principal.

---

### 8. REDESIGN: Dashboard Principal sem Sidebar

Esta e a mudanca mais significativa. Substituir a sidebar por um dashboard tipo "hub" onde todas as ferramentas sao cards visiveis e integrados.

**Nova Arquitetura de Layout:**

```text
┌──────────────────────────────────────────────────┐
│  Header: Avatar + Nome do Paciente    [Sair] [⚙] │
├──────────────────────────────────────────────────┤
│                                                  │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌────────┐│
│  │ Status  │ │ Health  │ │ Alertas │ │Atualiz.││
│  │ Geral   │ │ Score   │ │         │ │        ││
│  └─────────┘ └─────────┘ └─────────┘ └────────┘│
│                                                  │
│  ── MEUS DADOS DE SAUDE ─────────────────────── │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐    │
│  │Pac.│ │Prof│ │Cons│ │Lab │ │Img │ │Presc│    │
│  └────┘ └────┘ └────┘ └────┘ └────┘ └────┘    │
│                                                  │
│  ── MONITORAMENTO ───────────────────────────── │
│  ┌──────────────┐ ┌──────────────┐              │
│  │ Sinais Vitais│ │Avatar Saude  │              │
│  └──────────────┘ └──────────────┘              │
│                                                  │
│  ── COMPARTILHAMENTO ────────────────────────── │
│  ┌──────────────┐ ┌──────────────┐              │
│  │Acesso Prof.  │ │Compartilhar  │              │
│  └──────────────┘ └──────────────┘              │
│                                                  │
│  ── INTEGRACOES ─────────────────────────────── │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐    │
│  │FHIR│ │FDA │ │Pub │ │ICD │ │ANV │ │TISS│    │
│  └────┘ └────┘ └────┘ └────┘ └────┘ └────┘    │
│                                                  │
│  ── ADMIN (so admin) ────────────────────────── │
│  ┌────┐ ┌────┐ ┌────┐                           │
│  │Cfg │ │LGPD│ │API │                           │
│  └────┘ └────┘ └────┘                           │
└──────────────────────────────────────────────────┘
```

**Implementacao:**

- **`HealthLayout.tsx`**: Remover sidebar. Substituir por um header fino com avatar do paciente, nome, seletor de dependentes (dropdown), e botoes Sair/Config.
- **`HealthDashboard.tsx`**: Redesenhar como hub central com cards clicaveis organizados em secoes semanticas (Saude, Monitoramento, Compartilhamento, Integracoes, Admin).
- Cada card e um `Link` para a rota correspondente, exibindo icone + label + contador (ex: "5 exames").
- Ao clicar, navega para a pagina especifica. Um botao "Voltar" em cada pagina retorna ao dashboard.
- Manter o `HealthChatBubble` (Oraculo) como FAB no canto.

---

### Arquivos Impactados

| Arquivo | Acao |
|---------|------|
| `src/components/health/HealthLayout.tsx` | Redesign: remover sidebar, adicionar header fino |
| `src/components/health/HealthDashboard.tsx` | Redesign: hub de cards integrados |
| `src/hooks/useSubscription.ts` | Simplificar: tudo desbloqueado |
| `src/pages/Health.tsx` | Remover rotas de org/clinic/hospital/insurer |
| `src/pages/Login.tsx` | Adicionar validacao de convite no registro |
| `src/pages/Pricing.tsx` | Substituir por placeholder "Em breve" |
| `src/contexts/PatientContext.tsx` | Simplificar: remover logica B2B/org |

### Funcionalidades Extras Sugeridas para Paciente

Alem das mudancas acima, funcionalidades que fariam sentido numa plataforma centrada no paciente:

1. **Carteira de Vacinacao Digital** - ja existe `patient_vaccines`, expor no dashboard
2. **Lembretes de Medicamentos** - notificacoes baseadas nas prescricoes ativas
3. **Diario de Saude** - anotacoes livres do paciente sobre como se sente
4. **Exportar Historico (PDF)** - ja existe edge function `generate-health-report`
5. **QR Code de Emergencia** - compartilhar dados criticos (alergias, tipo sanguineo) via QR

