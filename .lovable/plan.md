

# Gerenciamento de API Keys de IA no Painel Admin

## Resumo
Adicionar uma nova aba "API Keys" no painel administrativo para configurar chaves de provedores de IA externos (Groq, OpenAI, Anthropic, OpenRouter, Google AI). O sistema de IA priorizara essas chaves e so usara o Lovable AI como fallback.

## O que sera feito

### 1. Nova aba "API Keys" no Admin
- Adicionar uma 6a aba no `TabsList` chamada "API Keys"
- Criar o componente `src/components/admin/ApiKeysSection.tsx`
- Interface visual similar a imagem de referencia: cards para cada provedor com campo de input mascarado, botoes Editar/Salvar/Excluir

### 2. Armazenamento das chaves
- Usar a tabela `site_settings` existente com uma nova key `ai_api_keys`
- O valor sera um objeto JSONB com a estrutura:
```text
{
  "groq": { "key": "gsk_xxx", "enabled": true },
  "openai": { "key": "sk-xxx", "enabled": true },
  "anthropic": { "key": "sk-ant-xxx", "enabled": true },
  "openrouter": { "key": "sk-or-xxx", "enabled": true },
  "google": { "key": "AIza-xxx", "enabled": true }
}
```
- As chaves ficam protegidas pelo RLS (somente admins podem ler/editar `site_settings`)

### 3. Logica de fallback no Edge Function `ai-assistant`
Atualizar a Edge Function para:
1. Buscar as API keys configuradas na tabela `site_settings`
2. Tentar chamar o provedor externo que tiver chave configurada (na ordem de prioridade: Groq > OpenAI > Google > Anthropic > OpenRouter)
3. Se a chamada falhar (erro, timeout), fazer fallback automatico para o Lovable AI Gateway
4. Retornar a resposta normalmente, independente da fonte

### 4. Mapeamento de provedores

| Provedor   | URL da API                                          | Modelo padrao                |
|------------|-----------------------------------------------------|------------------------------|
| Groq       | https://api.groq.com/openai/v1/chat/completions    | llama-3.3-70b-versatile      |
| OpenAI     | https://api.openai.com/v1/chat/completions          | gpt-4o-mini                  |
| Google     | https://generativelanguage.googleapis.com/v1beta/   | gemini-2.0-flash             |
| Anthropic  | https://api.anthropic.com/v1/messages               | claude-3-5-haiku-20241022    |
| OpenRouter | https://openrouter.ai/api/v1/chat/completions       | auto                         |

### 5. Componente ApiKeysSection - Funcionalidades
- Lista de provedores com icone de chave
- Campo de input mascarado (mostra apenas prefixo + ultimos 4 caracteres)
- Botao para revelar/ocultar a chave completa
- Botao Editar para alterar a chave
- Botao Excluir (icone lixeira) para remover a chave
- Link "Adquira sua chave de API" apontando para o site de cada provedor
- Indicador visual de status (configurado/nao configurado)

## Arquivos a criar/modificar

| Arquivo | Acao |
|---------|------|
| `src/components/admin/ApiKeysSection.tsx` | Criar - componente da aba API Keys |
| `src/pages/Admin.tsx` | Modificar - adicionar 6a aba "API Keys" |
| `supabase/functions/ai-assistant/index.ts` | Modificar - logica de fallback com provedores externos |

## Seguranca
- As chaves sao armazenadas na tabela `site_settings` protegida por RLS (somente admins)
- A Edge Function acessa as chaves via `service_role` key do Supabase (server-side)
- As chaves nunca sao expostas no frontend alem do painel admin
- O campo de input mascara a chave por padrao

