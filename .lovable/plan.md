

## Blog com Post Único e Atualizações Incrementais

### Mudança de Conceito

Em vez de criar um novo post diário por tópico, o sistema agora:
- Cria **um único post** por tópico na primeira execução (buscando todos os artigos disponíveis no PubMed, sem filtro de 24h)
- Nas execuções seguintes (diárias), busca apenas artigos das últimas 24h e **atualiza o post existente** com seções de atualização claramente marcadas com data

### Alterações no Banco de Dados

**Tabela `blog_posts`** — adicionar coluna:
- `last_checked_at` (timestamptz, nullable) — registra a última vez que o PubMed foi consultado para este post

Nenhuma nova tabela necessária.

### Edge Function `generate-blog-post` — Nova Lógica

**Primeira execução** (post não existe para o tópico):
1. Busca no PubMed **sem** `reldate` (todos os artigos disponíveis, `retmax=50`)
2. IA gera o post completo (~2000 palavras)
3. Insere em `blog_posts` com `last_checked_at = now()`

**Execuções seguintes** (post já existe):
1. Busca no PubMed com `reldate=1` (últimas 24h)
2. Filtra artigos cujos PMIDs já não estejam em `pubmed_articles`
3. Se houver artigos novos:
   - IA gera um **bloco de atualização** com base nos novos artigos
   - O bloco é formatado em markdown com marcação clara:

```markdown
---

## 📌 Atualização — 14 de março de 2026

*Novos achados identificados no PubMed nas últimas 24 horas:*

[conteúdo da atualização]

---
```

   - Concatena o bloco ao final do `content` existente
   - Adiciona novos PMIDs ao array `pubmed_articles`
   - Atualiza `last_checked_at`
4. Se não houver artigos novos, apenas atualiza `last_checked_at`

### Lógica do Cron

- Muda de "verificar se já gerou hoje" para "verificar se o post do tópico existe"
  - Se não existe → gera post completo (primeira vez)
  - Se existe → busca atualizações incrementais

### Admin (`BlogSection.tsx`)

- O botão "Gerar" muda de comportamento:
  - Se o tópico ainda não tem post → "Gerar Post" (cria o primeiro)
  - Se já tem post → "Verificar Atualizações" (busca novidades no PubMed)
- Mostrar na lista de posts a data da última verificação (`last_checked_at`)
- Um tópico terá no máximo **1 post** (relação 1:1 na prática)

### Páginas Públicas

- `Blog.tsx` e `BlogPost.tsx` permanecem iguais — a renderização markdown já suporta os blocos de atualização naturalmente
- As marcações de atualização com datas serão visíveis no corpo do post

### Passos de Implementação

1. Migração: adicionar coluna `last_checked_at` em `blog_posts`
2. Reescrever `generate-blog-post` Edge Function com lógica de criação vs. atualização incremental
3. Atualizar `BlogSection.tsx` — ajustar botões e labels para refletir o novo fluxo
4. Ajustar lógica do cron no Edge Function (remover check de "já gerou hoje")

