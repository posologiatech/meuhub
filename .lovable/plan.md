

## HealthCenter — Central de Acompanhamento de Saúde

Este é um módulo complexo e extenso. Vou dividi-lo em **fases de implementação** para que possamos construí-lo de forma incremental e funcional.

---

### Visão Geral dos Submódulos

1. **Paciente** — Identificação e histórico médico
2. **Profissionais** — Cadastro de médicos/profissionais
3. **Consultas** — Agenda vinculando profissional, local e queixa
4. **Exames de Sangue** — Upload de PDF/imagem → IA extrai parâmetros → tabelas temporais + gráficos
5. **Exames de Imagem** — Upload de laudos/imagens → IA lê laudo → linha do tempo
6. **Prescrições** — Upload de receitas → IA extrai medicamentos → vínculo com prescritor
7. **Avatar de Saúde** — Painel central com corpo humano interativo mostrando status por região

---

### Banco de Dados (Novas Tabelas)

```text
patients
├── id, user_id, full_name, birth_date, gender, blood_type,
│   allergies, chronic_conditions, emergency_contact, notes,
│   created_at, updated_at

health_professionals
├── id, user_id, full_name, specialty, crm_number,
│   phone, email, clinic_name, clinic_address,
│   created_at, updated_at

appointments
├── id, user_id, patient_id, professional_id,
│   date_time, clinic_name, clinic_address, clinic_phone,
│   chief_complaint, notes, status,
│   created_at, updated_at

lab_exams (upload do exame)
├── id, user_id, patient_id, professional_id,
│   exam_date, file_url, file_type, exam_type,
│   ai_raw_extraction (jsonb), status,
│   created_at

lab_results (cada parâmetro extraído)
├── id, exam_id, parameter_name, value, unit,
│   reference_min, reference_max, status (normal/alto/baixo),
│   created_at

imaging_exams
├── id, user_id, patient_id, professional_id,
│   exam_date, modality (RX/US/RM/TC), body_region,
│   file_url, report_text (laudo extraído pela IA),
│   ai_findings (jsonb), created_at

prescriptions
├── id, user_id, patient_id, professional_id,
│   prescription_date, file_url,
│   created_at

prescription_items (medicamentos extraídos)
├── id, prescription_id, medication_name, dosage,
│   frequency, duration, notes, created_at
```

Todas as tabelas terão `user_id` referenciando `auth.users(id)` com RLS para que cada usuário veja apenas seus dados. Storage bucket `health-files` para PDFs e imagens.

---

### Edge Functions

**`analyze-lab-exam`** — Recebe o arquivo (via URL do storage), envia para Lovable AI (Gemini 2.5 Pro, que suporta multimodal) pedindo extração estruturada de parâmetros bioquímicos com valores de referência. Retorna JSON que popula `lab_results`.

**`analyze-imaging-exam`** — Recebe imagem/PDF do exame, IA lê o laudo e extrai achados principais, região do corpo e conclusão. Popula `imaging_exams.report_text` e `ai_findings`.

**`analyze-prescription`** — Recebe PDF/imagem da receita, IA extrai cada medicamento com posologia. Popula `prescription_items`.

**`health-summary`** — Agrega os dados mais recentes do paciente (últimos exames, medicamentos ativos, achados de imagem) e gera uma avaliação por região corporal para o avatar.

---

### Frontend — Nova Rota `/health`

**Estrutura de páginas:**
- `/health` — Dashboard principal com avatar de saúde e resumo
- `/health/patient` — Dados do paciente e histórico médico
- `/health/professionals` — CRUD de profissionais
- `/health/appointments` — CRUD de consultas
- `/health/exams` — Upload e visualização de exames (sangue + imagem)
- `/health/prescriptions` — Upload e visualização de prescrições

**Avatar de Saúde (painel central):**
- SVG de corpo humano dividido em regiões (cabeça, tórax, abdômen, membros, etc.)
- Cada região recebe cor baseada no status: verde (normal), amarelo (atenção), vermelho (alerta)
- Clicando numa região, mostra os dados associados (exames, achados)
- A classificação vem da Edge Function `health-summary`

**Gráficos temporais:**
- Cada parâmetro bioquímico (glicemia, colesterol, creatinina, etc.) terá um gráfico de linha com o eixo X = data e faixa de referência como área sombreada
- Biblioteca: Recharts (já disponível via shadcn/charts)

---

### Fases de Implementação

**Fase 1** — Estrutura base
- Migração: criar todas as tabelas + bucket de storage + RLS
- Rota `/health` com layout e navegação lateral
- CRUD de Paciente (dados de identificação + histórico)
- CRUD de Profissionais de Saúde

**Fase 2** — Consultas e Exames de Sangue
- CRUD de Consultas (vinculando profissional)
- Upload de exames de sangue → Edge Function `analyze-lab-exam`
- Tabela de resultados com status (normal/alto/baixo)
- Gráficos temporais por parâmetro

**Fase 3** — Exames de Imagem e Prescrições
- Upload de exames de imagem → Edge Function `analyze-imaging-exam`
- Linha do tempo de exames de imagem
- Upload de prescrições → Edge Function `analyze-prescription`
- Lista de medicamentos por prescritor

**Fase 4** — Avatar de Saúde
- SVG interativo do corpo humano
- Edge Function `health-summary` para classificação por região
- Dashboard central integrando tudo

---

### Detalhes Técnicos

- **Autenticação**: Usa o `useAuth` existente — o módulo requer login
- **IA Multimodal**: Gemini 2.5 Pro via Lovable AI Gateway para análise de PDFs e imagens de exames
- **Storage**: Bucket `health-files` (privado, apenas o dono acessa via RLS)
- **Admin vs User**: Este módulo é para o **usuário logado** (não apenas admin), cada pessoa gerencia seus próprios dados de saúde

Dado o tamanho, recomendo começar pela **Fase 1** (tabelas + CRUD de paciente e profissionais). Posso implementar fase por fase.

