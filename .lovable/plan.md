

# Plano: Melhorar a Coleta de Métricas

## Problema
O sistema depende de cada serviço externo enviar métricas via POST (arquitetura PUSH), mas a maioria dos serviços não está configurada para fazer isso. Resultado: dados quase vazios no painel de analytics.

## Abordagem Proposta

### 1. Criar uma Edge Function de coleta automática (PULL)
Criar uma função `collect-metrics` que:
- Busca a lista de serviços ativos do banco
- Faz uma requisição GET para cada serviço em um endpoint padronizado (ex: `{service_url}/api/metrics`)
- Salva os dados retornados na tabela `service_metrics`
- Pode ser invocada via cron do Supabase ou manualmente pelo admin

### 2. Adicionar botão "Atualizar Métricas" no painel admin
- Botão na aba Stats que invoca a edge function `collect-metrics`
- Mostra feedback de quais serviços responderam e quais falharam
- Permite coleta manual sob demanda

### 3. Adicionar campo `metrics_endpoint` na tabela `services`
- Novo campo opcional para configurar o endpoint de métricas de cada serviço
- Editável no formulário de serviço existente

### 4. Manter compatibilidade com PUSH
- A edge function `report-metrics` continua funcionando normalmente
- Serviços podem usar PUSH ou PULL conforme preferência

## Arquivos a modificar
- **Nova migration**: adicionar coluna `metrics_endpoint` em `services`
- **Nova edge function**: `supabase/functions/collect-metrics/index.ts`
- **`src/components/admin/AnalyticsSection.tsx`**: botão "Atualizar Métricas"
- **`src/components/admin/ServiceFormDialog.tsx`**: campo metrics_endpoint
- **`src/integrations/supabase/types.ts`**: atualizado automaticamente

## Considerações
- Serviços externos precisam expor um endpoint `/api/metrics` com formato JSON padronizado
- A função trata erros por serviço (um serviço offline não impede coleta dos outros)
- Timeout de 10s por serviço para evitar travamentos

