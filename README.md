# MeuHub

Aplicação Web desenvolvida com React, Vite, TypeScript, Tailwind CSS e Supabase, hospedada no **Cloudflare Pages**.

## Tecnologias Utilizadas

- **Vite**
- **React 18**
- **TypeScript**
- **Tailwind CSS**
- **shadcn/ui**
- **Supabase**

## Como Rodar o Projeto Localmente

### Pré-requisitos
- Node.js (v18+) e npm ou Bun

```sh
# 1. Instalar as dependências
npm install

# 2. Iniciar o servidor de desenvolvimento
npm run dev

# 3. Gerar a build de produção
npm run build
```

## Deployment no Cloudflare Pages

1. Conecte este repositório no [Cloudflare Pages](https://dash.cloudflare.com/).
2. Defina as seguintes configurações de build:
   - **Framework Preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Adicione as variáveis de ambiente necessárias (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
4. O roteamento SPA está previamente configurado através do arquivo `public/_redirects`.

