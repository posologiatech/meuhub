

# Plano: Melhorias nas Integrações + Fluxo B2B/B2C Unificado

## Parte 1 — OpenFDA em Português

**Arquivo**: `src/pages/HealthIntegration.tsx` (função `OpenFDAIntegration`)

- Criar dicionário de tradução local para termos comuns de medicamentos PT→EN (ibuprofeno→ibuprofen, paracetamol→acetaminophen, etc.)
- Ao pesquisar, traduzir o termo antes de enviar à API da FDA
- Nos resultados, traduzir labels fixos e usar a edge function `ai-assistant` (Lovable AI) para traduzir os campos `indications_and_usage` e `warnings` para português automaticamente
- Fallback: se a tradução falhar, exibir o original em inglês
- Placeholder do input em português: "Pesquise em português (ex: ibuprofeno, metformina)..."

## Parte 2 — ANVISA com Bulas Expandíveis (sem link externo)

**Arquivo**: `src/pages/HealthIntegration.tsx` (função `ANVISAIntegration`)

- Expandir o dataset local com informações de bula resumida para cada classe: indicações, contraindicações, posologia padrão, efeitos colaterais
- Cada card será um `Collapsible` que ao clicar expande mostrando os detalhes da bula
- Adicionar campo de busca que filtra tanto por classe quanto por medicamento individual
- Remover o card com link externo para o portal ANVISA
- Adicionar mais classes terapêuticas (20+ categorias)

## Parte 3 — TISS/ANS Totalmente Interno

**Arquivo**: `src/pages/HealthIntegration.tsx` (função `TISSIntegration`)

- Expandir a tabela TISS com mais procedimentos (50+ entries cobrindo as categorias mais usadas)
- Adicionar filtros por tipo (Consulta, Exame, Imagem, Procedimento)
- Ao clicar num procedimento, expandir com detalhes: descrição completa, porte, valor de referência
- Remover o card com link externo para o portal ANS
- Toda a consulta acontece dentro do sistema

## Parte 4 — Corrigir Avatar Duplicado

**Arquivo**: `src/components/health/HealthLayout.tsx`

O problema está no `SelectTrigger` (linha 139-148): ele mostra o avatar do paciente selecionado E o `SelectValue` que renderiza o item selecionado (que também tem avatar). Solução:
- Remover o avatar dentro do `SelectTrigger` e usar apenas `SelectValue` com render customizado, ou
- Usar `SelectValue` sem conteúdo e renderizar apenas o avatar + nome manualmente dentro do trigger

## Parte 5 — Fluxo B2B vs B2C sem Conflitos

O problema central: ao logar, o sistema mostra "Paciente ativo" na sidebar, o que faz sentido para B2C (usuário final gerenciando sua saúde) mas é confuso para B2B (clínica/hospital onde o "usuário" é um profissional).

**Solução: Detectar contexto por org_members**

```text
┌──────────────────────────────────────────────────┐
│  Login                                           │
├──────────────────────────────────────────────────┤
│                                                  │
│  Usuário pertence a uma organização (B2B)?       │
│  ┌─── SIM ──────────────────────────────────┐    │
│  │ Dashboard mostra: Org overview            │    │
│  │ Sidebar: "Sua Organização" no topo        │    │
│  │ Pacientes = pacientes da organização      │    │
│  │ Menu extra: Gestão de Equipe              │    │
│  └──────────────────────────────────────────┘    │
│  ┌─── NÃO ──────────────────────────────────┐    │
│  │ Dashboard mostra: Seus dados pessoais     │    │
│  │ Sidebar: "Meu Perfil" no topo (nome user) │    │
│  │ Pacientes = seus dependentes/você mesmo   │    │
│  │ Sem menu de gestão de equipe              │    │
│  └──────────────────────────────────────────┘    │
│                                                  │
└──────────────────────────────────────────────────┘
```

**Implementação**:

1. **`src/contexts/PatientContext.tsx`**: Adicionar query à tabela `org_members` para detectar se o usuário pertence a alguma organização. Expor `userOrg` e `isOrgUser` no contexto.

2. **`src/components/health/HealthLayout.tsx`**:
   - Topo da sidebar: Se B2C, mostrar nome do usuário com avatar do perfil (não do paciente). Label "Meus Dependentes" para o seletor de paciente.
   - Se B2B, mostrar nome da organização com logo. Label "Paciente" para o seletor.
   - Seção "Saúde" sempre visível para ambos.
   - Seção "Organização" visível apenas para B2B (org owner/admin): gestão de membros, analytics.

3. **Header da sidebar reformulado**:
   - B2C: Avatar do usuário + nome + "Conta pessoal"
   - B2B: Logo da org + nome da org + role do usuário
   - Abaixo: seletor de paciente (com label contextual)

## Arquivos Modificados

| Arquivo | Ação |
|---|---|
| `src/pages/HealthIntegration.tsx` | Reescrever OpenFDA (tradução PT), ANVISA (bulas expandíveis), TISS (sem link externo, mais dados) |
| `src/components/health/HealthLayout.tsx` | Corrigir avatar duplicado, sidebar contextual B2B/B2C |
| `src/contexts/PatientContext.tsx` | Adicionar detecção de organização (isOrgUser, userOrg) |
| `supabase/functions/ai-assistant/index.ts` | Adicionar modo "translate" para traduzir resultados OpenFDA |

