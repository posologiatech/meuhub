

# Prof. Sérgio Araújo — Hub de Serviços

Portal profissional e corporativo que centraliza todos os seus serviços e plataformas educacionais, com área administrativa completa e edição assistida por IA.

---

## 1. Homepage Pública (Landing Page)

Uma página moderna e profissional com:
- **Header** com logo/nome "Prof. Sérgio Araújo" e botão de login admin
- **Hero section** com título, subtítulo e chamada para ação
- **Catálogo de serviços** em cards organizados por categorias (ex: "Pesquisa & IA", "Metodologias Ativas", "Avaliação", "Clínica"), cada card com ícone, nome, descrição curta e link para o serviço externo
- **Seção "Sobre"** com informações do professor
- **Footer** com links e contato
- Design corporativo/profissional com tons neutros e uma cor de destaque

### Serviços Iniciais:
| Serviço | URL | Categoria sugerida |
|---|---|---|
| ScholarAI | scholarai.posologia.app | Pesquisa & IA |
| Agentes Posológicos | agentes-ai.posologia.app | Pesquisa & IA |
| Prova Fácil | provafacil.posologia.app | Avaliação |
| Posologia Clinical Hub | simulador.posologia.app | Clínica |
| TBL Digital | tbl.posologia.app | Metodologias Ativas |
| Flip Digital | flip.posologia.app | Metodologias Ativas |
| PBL Virtual | pbl.posologia.app | Metodologias Ativas |

---

## 2. Autenticação (Somente Admin)

- Login com email/senha via Supabase Auth
- Sem cadastro público — apenas admin pré-configurado
- Sistema de roles seguro (tabela `user_roles` separada) para verificar permissão de admin
- Redirecionamento para painel administrativo após login

---

## 3. Painel Administrativo

### 3.1 Gestão de Serviços
- Listar, adicionar, editar e excluir serviços/páginas
- Para cada serviço: nome, descrição, URL, ícone, categoria, ordem de exibição, status (ativo/inativo)
- Gestão de categorias (criar, renomear, reordenar, excluir)
- Drag & drop para reordenar serviços

### 3.2 Edição do Conteúdo da Home (com IA)
- Editar textos do hero, seção sobre, e outros blocos de conteúdo
- **Assistente IA** integrado (via Lovable AI) que pode:
  - Gerar e reescrever textos
  - Sugerir descrições para serviços
  - Ajudar na criação de conteúdo
- Preview das alterações antes de publicar

### 3.3 Personalização Visual (com IA)
- Alterar cores principais do site (cor de destaque, fundo, texto)
- Escolher entre layouts predefinidos para a homepage
- Assistente IA para sugerir paletas de cores e combinações
- As configurações visuais são salvas no banco e aplicadas dinamicamente

---

## 4. Experiência de Onboarding

- Na primeira visita do admin ao painel, um guia passo a passo explicando as funcionalidades
- Tooltips nos principais elementos da interface
- Fluxo guiado para adicionar o primeiro serviço

---

## 5. Banco de Dados (Supabase)

Tabelas necessárias:
- **services** — serviços/páginas do agregador
- **categories** — categorias dos serviços
- **site_settings** — configurações visuais e conteúdo da home
- **user_roles** — roles de admin (segurança)
- **profiles** — perfil do admin

---

## 6. Responsividade

- Layout totalmente responsivo (desktop, tablet e mobile)
- Cards de serviço adaptam-se ao tamanho da tela
- Menu mobile com navegação adequada

