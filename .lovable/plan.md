

# Automação de Envio de Métricas via Cron Job

## Problema Atual
As Edge Functions `send-metrics-to-hub` existem nos projetos externos, mas precisam ser chamadas manualmente. Não há agendamento automático.

## Solução
Criar um **prompt template atualizado** que inclua a configuração de um cron job (`pg_cron` + `pg_net`) em cada projeto externo, para chamar a Edge Function automaticamente em um intervalo definido.

Além disso, adicionar no painel Admin do Hub uma indicação visual de **quando cada serviço enviou métricas pela última vez**.

## O que será feito

### 1. Template de Prompt Atualizado (para colar nos projetos externos)
O template incluirá instruções para:
- Habilitar as extensões `pg_cron` e `pg_net`
- Criar um cron job que chama `send-metrics-to-hub` a cada **24 horas** (configurável)
- Usar o `SUPABASE_URL` e `anon key` do próprio projeto para invocar a função

### 2. Indicador "Última atualização" no Hub
No painel de Analytics (`AnalyticsSection.tsx`), mostrar para cada serviço a data/hora do último registro em `service_metrics`, para que você saiba se os dados estão chegando.

## Detalhes Técnicos

### Cron Job (executado em cada projeto externo via SQL)
```sql
-- Habilitar extensões
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Agendar envio diário às 03:00 UTC
select cron.schedule(
  'send-metrics-daily',
  '0 3 * * *',
  $$
  select net.http_post(
    url := '<PROJECT_URL>/functions/v1/send-metrics-to-hub',
    headers := '{"Content-Type":"application/json","Authorization":"Bearer <ANON_KEY>"}'::jsonb,
    body := '{}'::jsonb
  ) as request_id;
  $$
);
```

### Alteração no AnalyticsSection.tsx
- Buscar o campo `metric_date` mais recente de `service_metrics` por `service_id`
- Exibir um badge com "Última atualização: há X horas" ao lado de cada serviço

## Arquivos a criar/modificar
- `src/components/admin/AnalyticsSection.tsx` — adicionar indicador de última atualização
- Template de prompt será fornecido como texto para copiar e colar nos outros projetos

## Frequência recomendada
- **Diário (1x/dia)** — suficiente para métricas como usuários, receita, MRR
- Se precisar de dados mais frequentes (ex: requests de IA em tempo real), pode mudar para a cada hora: `'0 * * * *'`

