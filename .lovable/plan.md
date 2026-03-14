

## Zettelkasten Ideas Module — Plano de Implementação

### Visão Geral

Criar um módulo de notas/ideias inspirado no método Zettelkasten, onde o admin registra insights rápidos e uma IA conecta essas ideias (automática ou manualmente), gerando insights, caminhos metodológicos e oportunidades inovadoras.

### Database — 2 novas tabelas

**`ideas`** — Notas individuais (Zettels):
- `id` (uuid, PK), `user_id` (uuid, NOT NULL), `title` (text), `content` (text), `tags` (text[], default '{}'), `is_archived` (boolean, default false), `created_at`, `updated_at`

**`idea_connections`** — Resultados das conexões feitas pela IA:
- `id` (uuid, PK), `user_id` (uuid), `idea_ids` (uuid[], NOT NULL) — quais ideias foram conectadas, `insights` (text) — markdown com os insights gerados, `methodology_paths` (text) — caminhos metodológicos sugeridos, `created_at`

RLS: Apenas o próprio usuário (admin) pode ler/escrever suas ideias e conexões.

### Edge Function — `connect-ideas`

1. Recebe `idea_ids[]` (selecionadas) ou flag `all` para usar todas as não-arquivadas
2. Busca o conteúdo das ideias no banco
3. Envia para o Lovable AI Gateway com um prompt estruturado que pede:
   - Conexões e padrões entre as ideias
   - Insights inesperados
   - Caminhos metodológicos novos
   - Produtos/processos inovadores possíveis
   - Oportunidades de vantagem competitiva
4. Salva o resultado em `idea_connections`
5. Retorna o resultado

### Automação diária

Mesmo padrão do blog: pg_cron + pg_net dispara a Edge Function diariamente (horário configurável) para conectar todas as ideias ativas automaticamente.

### Frontend

**Nova aba "Ideias" no Admin** com 3 sub-visões:

1. **Lista de Ideias** — CRUD rápido de notas (título, conteúdo, tags), com checkbox para seleção múltipla
2. **Botão "Conectar Ideias"** — Dispara a IA para as ideias selecionadas (ou todas)
3. **Histórico de Conexões** — Lista de conexões anteriores com os insights gerados, renderizados em markdown

**Nova rota pública `/ideas`** (opcional) — ou manter privado apenas no admin.

### Passos de Implementação

1. Criar tabelas `ideas` e `idea_connections` com RLS
2. Criar Edge Function `connect-ideas` com integração Lovable AI
3. Configurar pg_cron para execução diária automática
4. Criar componente `IdeasSection.tsx` no admin (CRUD de notas + conexão IA + histórico)
5. Adicionar aba "Ideias" ao painel Admin

