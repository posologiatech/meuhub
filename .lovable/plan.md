

## Chatbot de Triagem - Plano de Implementação

### Visão Geral

Criar um assistente de IA para triagem inicial de sintomas que o paciente pode usar antes de uma consulta. O chatbot guia o paciente por perguntas estruturadas sobre sintomas, gera uma classificação de urgência (verde/amarelo/vermelho) e salva o resultado vinculado à consulta agendada.

### Arquitetura

```text
┌─────────────────────┐     ┌──────────────────────┐     ┌──────────────┐
│  TriageChatDialog    │────▶│  Edge Function        │────▶│  Lovable AI  │
│  (componente React)  │◀────│  symptom-triage       │◀────│  Gateway     │
└─────────────────────┘     └──────────────────────┘     └──────────────┘
         │                           │
         ▼                           ▼
   Salva resultado            Usa dados do paciente
   em triage_results          (idade, condições crônicas)
```

### 1. Migração de Banco de Dados

Nova tabela `triage_results`:

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | uuid PK | |
| user_id | uuid | Dono do registro |
| patient_id | uuid | Paciente triado |
| appointment_id | uuid (nullable) | Consulta vinculada |
| symptoms | text | Sintomas relatados |
| conversation | jsonb | Histórico do chat |
| urgency_level | text | green / yellow / red |
| ai_summary | text | Resumo da IA |
| recommendations | text | Orientações |
| created_at | timestamptz | |

RLS: usuário lê/insere/deleta os próprios registros.

### 2. Edge Function `symptom-triage`

- Recebe `{ messages, patient_id }` com JWT do usuário
- Busca dados do paciente (idade, condições crônicas, alergias) via service_role
- System prompt especializado em triagem com protocolo de Manchester simplificado
- Instrui a IA a sempre classificar urgência ao final (verde/amarelo/vermelho)
- Usa streaming SSE como o `health-chat` existente
- Ao receber flag `{ finalize: true }`, a IA retorna JSON estruturado via tool calling com: `urgency_level`, `summary`, `recommendations`

### 3. Componente `TriageChatDialog`

- Dialog/Sheet que abre a partir da tela de consultas ou do dashboard
- Fluxo guiado: a IA inicia perguntando "Quais sintomas você está sentindo?"
- Chat com streaming (mesmo padrão do `HealthChatBubble`)
- Botão "Finalizar Triagem" que solicita o resumo estruturado da IA
- Exibe card de resultado com badge colorido de urgência
- Salva resultado na tabela `triage_results`
- Opção de vincular a uma consulta existente ou criar nova

### 4. Integração na Interface

- Botão "Triagem de Sintomas" na lista de consultas (`AppointmentsList`)
- Card de triagem no `HealthDashboard` mostrando últimas triagens
- Badge de urgência visível na consulta quando há triagem vinculada
- Item no menu lateral do HealthLayout

### 5. Detalhes Técnicos

- Modelo: `google/gemini-3-flash-preview` (já usado no health-chat)
- Autenticação: JWT validado na edge function (mesmo padrão existente)
- O prompt incluirá protocolo de triagem com perguntas sobre: localização da dor, intensidade (0-10), duração, sintomas associados, histórico relevante
- A classificação final usa tool calling para garantir formato estruturado

### Arquivos Impactados

- **Criar**: `supabase/functions/symptom-triage/index.ts`
- **Criar**: `src/components/health/TriageChatDialog.tsx`
- **Criar**: migração SQL para tabela `triage_results`
- **Editar**: `src/components/health/AppointmentsList.tsx` (botão de triagem)
- **Editar**: `src/components/health/HealthDashboard.tsx` (card de triagens recentes)
- **Editar**: `src/components/health/HealthLayout.tsx` (nav item)
- **Editar**: `src/integrations/supabase/types.ts` (auto-atualizado)
- **Editar**: `supabase/config.toml` (nova function)

