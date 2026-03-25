

# Integração Google Calendar com Consultas

## Resumo

Ao salvar uma nova consulta, o sistema criará automaticamente um evento no Google Calendar do usuário logado, com todas as informações (título, endereço, telefone, horário, queixa principal).

## Pré-requisitos

Para acessar o Google Calendar API em nome do usuário, o login via Google precisa solicitar o escopo `https://www.googleapis.com/auth/calendar.events`. Atualmente, o login Google do Supabase não solicita esse escopo, então será necessário:

1. **Configurar o escopo no Supabase Dashboard**: Em Authentication → Providers → Google, adicionar o escopo `https://www.googleapis.com/auth/calendar.events`
2. **Atualizar o código de login**: Passar o escopo extra na chamada `signInWithOAuth`
3. **Reautenticar**: O usuário precisará fazer logout e login novamente para conceder a nova permissão

## Plano de Implementação

### 1. Atualizar login Google para solicitar escopo do Calendar

**Arquivo**: `src/hooks/useAuth.ts`

Adicionar o escopo `https://www.googleapis.com/auth/calendar.events` nas options do `signInWithOAuth`, e incluir `queryParams: { access_type: "offline" }` para garantir que o token de acesso fique disponível na sessão.

### 2. Criar Edge Function `sync-google-calendar`

**Arquivo**: `supabase/functions/sync-google-calendar/index.ts`

- Recebe o JWT do usuário autenticado
- Extrai o `provider_token` da sessão (token OAuth do Google)
- Chama a Google Calendar API (`POST https://www.googleapis.com/calendar/v3/calendars/primary/events`) para criar o evento
- Monta o evento com:
  - **Summary**: "Consulta — {nome do profissional ou clínica}"
  - **Description**: queixa principal + notas + telefone
  - **Location**: endereço da clínica
  - **Start/End**: data/hora da consulta (duração padrão de 1h)
- Retorna o `eventId` do Google Calendar
- Suporta também atualização (PUT) e exclusão (DELETE) de eventos

### 3. Adicionar coluna `google_event_id` na tabela appointments

**Migration SQL**: Adicionar coluna para rastrear o ID do evento no Google Calendar, permitindo atualizações e exclusões futuras.

```sql
ALTER TABLE public.appointments
ADD COLUMN google_event_id text DEFAULT NULL;
```

### 4. Integrar no fluxo de salvar consulta

**Arquivo**: `src/components/health/AppointmentsList.tsx`

- Após salvar a consulta no banco com sucesso, invocar a Edge Function `sync-google-calendar`
- Passar o `provider_token` da sessão atual (disponível via `session.provider_token`)
- Salvar o `google_event_id` retornado na consulta
- Ao editar, atualizar o evento existente; ao excluir, remover do Calendar
- Mostrar feedback via toast ("Adicionado ao Google Calendar")
- Se falhar (token expirado, sem permissão), mostrar aviso mas não bloquear o salvamento

### 5. Registrar no config.toml

Adicionar a entrada `[functions.sync-google-calendar]` com `verify_jwt = false` (validação em código).

---

## Detalhes Técnicos

- O `provider_token` do Google fica disponível na sessão Supabase após login OAuth, mas é efêmero — expira em ~1h. O frontend enviará esse token na chamada da Edge Function.
- A Edge Function usa a Google Calendar REST API diretamente (sem SDK), evitando dependências extras.
- A integração é best-effort: se o token estiver expirado, a consulta é salva normalmente e o usuário vê um aviso pedindo para relogar.

## Ação Manual Necessária

Você precisará adicionar o escopo do Google Calendar no **Supabase Dashboard** (Authentication → Providers → Google → Scopes): `https://www.googleapis.com/auth/calendar.events`

