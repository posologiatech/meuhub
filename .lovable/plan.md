

# Reformulacao Geral — HealthCenter como Sistema Principal

## Resumo

O sistema deixa de ser um hub generico e passa a ser o HealthCenter. Usuarios comuns caem direto no HealthCenter apos login. Todas as funcionalidades administrativas (servicos, blog, ideias, analytics, etc.) ficam exclusivas dentro do painel `/admin`. A home page e reformulada para apresentar o HealthCenter. O rodape e atualizado com links do HealthCenter.

## Mudancas

### 1. Home Page (`src/pages/Index.tsx`)
- Reescrever completamente para ser uma landing page do HealthCenter
- Remover `ServicesSection` e `AboutSection`
- Novo hero focado em saude: Health Score, IA clinica, monitoramento
- Secoes: Features do HealthCenter, Como Funciona, Planos (link para /pricing), Documentacao (link para /docs)
- Manter Header com login e controles de preferencias
- Remover links para `#servicos` e `#sobre`

### 2. Header (`src/components/Header.tsx`)
- Remover links de navegacao para "Servicos" e "Sobre"
- Remover link para "Blog" (fica so no admin)
- Manter: logo, login button, PreferencesControls
- Para admin logado: manter botao do painel admin
- Para usuario logado nao-admin: mostrar botao "HealthCenter" que leva para `/health`

### 3. Footer (`src/components/Footer.tsx`)
- Substituir "Produtos" (lista de servicos) por links do HealthCenter: Documentacao, Planos, API
- Substituir "Empresa > Sobre Nos / Servicos" por: LGPD, Portal Profissional, Analytics
- Manter contato e branding Posologia

### 4. HeroSection (`src/components/HeroSection.tsx`)
- Reescrever para apresentar o HealthCenter: titulo sobre gestao inteligente de saude, subtitulo sobre IA, CTAs "Comecar Agora" (login) e "Ver Documentacao" (/docs)

### 5. Login redirect (`src/pages/Login.tsx`)
- Manter: admin vai para `/admin`, usuario comum vai para `/health` (ja esta assim)

### 6. Admin (`src/pages/Admin.tsx`)
- Nenhuma mudanca estrutural — tudo ja esta la e continua acessivel apenas para admin
- A aba "Saude" no bottom nav ja existe e leva para `/health`

### 7. Rotas (`src/App.tsx`)
- Manter todas as rotas existentes (nada e removido)
- Blog, ideias, etc. continuam acessiveis por URL mas nao terao links publicos

## Arquivos Modificados

| Arquivo | Acao |
|---|---|
| `src/pages/Index.tsx` | Reescrever — landing page do HealthCenter |
| `src/components/Header.tsx` | Remover links servicos/sobre/blog, adicionar link HealthCenter para logados |
| `src/components/Footer.tsx` | Substituir links por conteudo HealthCenter |
| `src/components/HeroSection.tsx` | Reescrever hero para HealthCenter |

## O que NAO muda

- Nenhuma rota e removida
- Painel admin continua identico
- HealthCenter e todo o modulo de saude continuam intactos
- Blog, ideias, servicos continuam funcionando (acessiveis apenas via admin)
- Sistema de autenticacao e roles inalterado

