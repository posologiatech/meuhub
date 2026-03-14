

# Plano: Integração de Coleta de Métricas no Ecossistema

## Diagnóstico

Nenhum dos 7 serviços tem `metrics_endpoint` configurado. O botão "Atualizar Métricas" funciona, mas pula todos os serviços porque não há de onde buscar dados. Os 3 registros existentes (Prova Fácil, ScholarAI, PBL Virtual) foram inseridos manualmente há 8 dias.

## Solução: Edge Function Padronizada para Cada Projeto Externo

Cada projeto do ecossistema (ScholarAI, Prova Fácil, etc.) é um projeto Supabase separado. Para coletar dados reais, cada um precisa expor um endpoint de métricas.

### Passo 1 — Criar template de Edge Function `hub-metrics`

Criar um arquivo-modelo que pode ser copiado para cada projeto externo. A função:
- Consulta `auth.users` para contar usuários totais
- Consulta sessões recentes para usuários ativos
- Retorna JSON padronizado no formato que o Hub espera
- Protegida por uma chave compartilhada (API key simples)

```text
GET /hub-metrics?key=SHARED_SECRET

Response:
{
  "total_users": 42,
  "active_users": 15,
  "subscribers": 3,
  "ai_requests": 120,
  "ai_tokens_used": 45000,
  "ai_cost_usd": 1.23,
  "revenue_usd": 0,
  "mrr_usd": 0
}
```

### Passo 2 — Atualizar `collect-metrics` no Hub

- Enviar a chave compartilhada (secret `HUB_METRICS_KEY`) como header ao chamar cada endpoint
- Melhorar logs e feedback de erros

### Passo 3 — Configurar `metrics_endpoint` de cada serviço

Atualizar a tabela `services` com os endpoints corretos:
- `https://<project-ref>.supabase.co/functions/v1/hub-metrics?key=SECRET`

### Passo 4 — Página de instruções no Admin

Adicionar uma seção "Integração" no painel admin com:
- O código da edge function template para copiar
- Instruções passo-a-passo para implantar em cada projeto
- Status de conexão de cada serviço (conectado/sem endpoint/erro)

## O que posso fazer AGORA neste projeto

1. **Criar o template** da edge function `hub-metrics` em `supabase/functions/hub-metrics/index.ts` — serve como modelo e também funciona para ESTE projeto (o Hub pode reportar suas próprias métricas)
2. **Adicionar secret** `HUB_METRICS_KEY` para autenticação entre projetos
3. **Atualizar `collect-metrics`** para enviar a chave de autenticação
4. **Criar seção de instruções** no admin para facilitar a implantação nos outros projetos
5. **Configurar os `metrics_endpoint`** dos serviços no banco (ficarão prontos assim que os projetos externos tiverem a function implantada)

## Limitação

Não posso editar os outros projetos Lovable a partir daqui. Após esta implementação, será necessário acessar cada projeto externo e implantar a edge function `hub-metrics` neles. Posso fornecer o código completo e as instruções.

## Arquivos a criar/modificar

- `supabase/functions/hub-metrics/index.ts` — template + self-reporting
- `supabase/functions/collect-metrics/index.ts` — enviar auth header
- `src/components/admin/IntegrationGuide.tsx` — instruções no admin
- `src/pages/Admin.tsx` — nova aba "Integração"
- Migration: popular `metrics_endpoint` nos serviços existentes

