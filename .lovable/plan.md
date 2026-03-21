

# Plano: Integrações com APIs de Saúde + Destaque ao Blog na Home

## Parte 1 — Remover botão "Painel" do Header

O botão "Painel" (admin) será removido do Header. O acesso ao admin já existe dentro do sidebar do HealthCenter, tornando-o redundante na navegação pública.

**Arquivo**: `src/components/Header.tsx`
- Remover o bloco condicional `{isAdmin && <Button>Painel</Button>}` tanto no desktop quanto no mobile

## Parte 2 — Adicionar seção Blog na Home Page

Criar uma nova seção na home que puxa os últimos artigos publicados do blog e exibe com destaque, com link para `/blog`.

**Arquivo novo**: `src/components/BlogPreviewSection.tsx`
- Query aos últimos 3 posts do blog via Supabase (`blog_posts` table)
- Cards com título, resumo, tópico e data
- CTA "Ver todos os artigos" → `/blog`
- Design consistente com FeaturesSection (motion, cards com borda)

**Arquivo**: `src/pages/Index.tsx`
- Adicionar `<BlogPreviewSection />` entre HowItWorksSection e Footer

## Parte 3 — Integrações com APIs de Saúde (nova seção informativa)

Adicionar uma seção na home e na documentação destacando as integrações possíveis com APIs de saúde que tornam o sistema mais inteligente. Estas são integrações planejadas/arquiteturais que agregam valor B2B:

**Arquivo novo**: `src/components/IntegrationsSection.tsx`

Seção visual na home com as seguintes integrações destacadas:

| Integração | Descrição | Valor |
|---|---|---|
| **HL7 FHIR** | Padrão internacional de interoperabilidade — conectar com prontuários eletrônicos (PEP), hospitais, laboratórios | Importação/exportação automática de dados clínicos |
| **OpenFDA API** | Base de dados da FDA sobre medicamentos, reações adversas, recalls | Enriquecer análise de prescrições com dados oficiais de farmacovigilância |
| **PubMed/NCBI API** | Acesso a artigos científicos e evidências clínicas | Fundamentar recomendações do Health Score com literatura científica |
| **ICD-11 (OMS)** | Classificação Internacional de Doenças | Padronizar diagnósticos e condições dos pacientes |
| **ANVISA API** | Dados regulatórios de medicamentos no Brasil | Validação de registros, bulas e alertas sanitários |
| **TISS/ANS** | Padrão de comunicação com operadoras de saúde brasileiras | Integração com planos de saúde para autorizações e guias |

Design: grid de cards com ícones, animações framer-motion, badge "Em breve" ou "Disponível"

## Arquivos Modificados

| Arquivo | Ação |
|---|---|
| `src/components/Header.tsx` | Remover botão "Painel" (desktop e mobile) |
| `src/components/BlogPreviewSection.tsx` | **Criar** — seção de preview do blog |
| `src/components/IntegrationsSection.tsx` | **Criar** — seção de integrações com APIs de saúde |
| `src/pages/Index.tsx` | Adicionar BlogPreviewSection e IntegrationsSection |

## Ordem das seções na Home

1. Hero
2. Features
3. Integrações com APIs de Saúde (novo)
4. Como Funciona
5. Blog (novo)
6. Footer

