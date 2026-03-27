

## Reformulação: 3 Perfis de Acesso + Prontuário Eletrônico + Agenda (Inspirado iClinic)

### Visão Geral

Reestruturar o sistema em **3 perfis de acesso** com interfaces e permissões distintas, e adicionar funcionalidades de **Prontuário Eletrônico** e **Agenda** inspirados na Afya iClinic.

### Os 3 Perfis

```text
┌──────────────────┬─────────────────────┬─────────────────────┐
│    PACIENTE       │    PROFISSIONAL      │    CLÍNICA/ADMIN    │
│  (somente leitura)│  (atendimento)       │  (gestão completa)  │
├──────────────────┼─────────────────────┼─────────────────────┤
│ Dashboard saúde   │ Agenda semanal       │ Tudo do profissional│
│ Exames (visualiz.)│ Fila de atendimento  │ Gestão de equipe    │
│ Prescrições (vis.)│ Prontuário eletrôn.  │ Config. clínica     │
│ Consultas (agendar│ Prescrição eletrôn.  │ Relatórios/Analytics│
│  e visualizar)    │ Solicitação exames   │ Financeiro          │
│ IA: análises +    │ Calculadoras médicas │ Multi-profissional  │
│  orientações      │ Assinatura digital   │ Cadastro procedim.  │
│ Triagem IA        │ CID-10              │ Lembretes SMS/email │
│ Health Score      │ Emissão documentos   │ Config. convênios   │
│                  │ Compartilh. prontuár.│ Lista de espera     │
│                  │ WhatsApp prescrição  │                     │
│                  │ Tags de lembrete     │                     │
│                  │ Controle de vacinas  │                     │
└──────────────────┴─────────────────────┴─────────────────────┘
```

### Detecção do Perfil

O perfil será determinado automaticamente:
- **Paciente**: Conta pessoal (free) sem vínculo `org_members`, ou membro com role `member`
- **Profissional**: Membro de organização com role `professional`
- **Clínica/Admin**: Membro com role `owner` ou `admin`

Nova coluna na tabela `profiles`: `user_type` (`patient` | `professional` | `clinic_admin`) para override manual. O `PatientContext` e `useSubscription` serão atualizados para expor `userRole`.

### Fase 1: Infraestrutura de Perfis

**1.1. Migração de banco**
- Tabela `medical_records` (prontuário): `id`, `patient_id`, `professional_id`, `user_id`, `appointment_id`, `content` (jsonb — campos personalizados), `signed_at`, `signature_hash`, `created_at`
- Tabela `medical_record_templates` (modelos de prontuário por especialidade): `id`, `user_id`, `name`, `specialty`, `fields` (jsonb — definição dos campos personalizáveis)
- Tabela `clinical_documents` (atestados, laudos, solicitações): `id`, `record_id`, `doc_type` (atestado/laudo/solicitacao_exame/receita), `content` (jsonb), `signed_at`, `pdf_url`
- Tabela `medical_calculators_log` (registro de cálculos): `id`, `patient_id`, `calculator_type`, `input_data` (jsonb), `result` (jsonb), `created_at`
- Tabela `patient_vaccines` (controle vacinas): `id`, `patient_id`, `vaccine_name`, `dose`, `applied_at`, `source` (pública/privada), `notes`
- Tabela `patient_tags` (tags de lembrete): `id`, `patient_id`, `professional_id`, `label`, `color`
- Tabela `waiting_list` (lista de espera): `id`, `patient_id`, `professional_id`, `preferred_dates`, `notes`, `status`, `created_at`
- Adicionar `user_type` em `profiles`

**1.2. Hook `useUserRole`**
- Retorna `{ role: 'patient' | 'professional' | 'clinic_admin', permissions }` baseado em `org_members.role` + `profiles.user_type`
- Define quais módulos cada perfil pode acessar

**1.3. Refatorar `HealthLayout.tsx`**
- Sidebar dinâmica baseada no role:
  - **Paciente**: Dashboard, Consultas, Exames, Imagem, Prescrições, Triagem IA
  - **Profissional**: Agenda, Fila, Prontuário, Prescrição Eletrônica, Pacientes, Calculadoras, CID-10, Documentos
  - **Clínica**: Tudo do profissional + Equipe, Config, Analytics, Lista de Espera, Lembretes

### Fase 2: Interface do Paciente (Read-Only)

**2.1. Dashboard do Paciente** (adaptar o existente)
- Manter Health Score, Avatar, Alertas, Recomendações IA
- Remover botões de edição/criação
- Cards de resumo: próxima consulta, exames pendentes, prescrições ativas
- Botão "Agendar Consulta" (único ponto de escrita)
- IA funciona normalmente (análise de exames, orientações)

**2.2. Telas read-only**
- Exames, Prescrições, Imagem: mesma visualização atual mas sem botões de upload/edição/exclusão
- Consultas: pode visualizar + agendar novas, mas não editar existentes

### Fase 3: Prontuário Eletrônico (Profissional)

**3.1. Componente `MedicalRecord.tsx`**
- Layout inspirado na Imagem 1: cronologia vertical com timeline por data
- Cada entrada mostra: data, profissional, tipo (Retorno/Primeira consulta), horário
- Campos editáveis: Peso, Altura, IMC (calculado), Pressão, campos personalizados
- Filtro por tipo e período
- Botões: Compartilhar, Imprimir

**3.2. Campos Personalizados `RecordFieldsEditor.tsx`**
- Modal inspirado na Imagem 2: grid de tipos de campo
- Tipos: Texto curto, Texto longo, Numérico, Cálculo IMC, Verdadeiro/Falso, Lista, Múltipla escolha, Data, Prescrição de óculos
- Templates salvos por especialidade
- Drag & drop para reordenar seções

**3.3. Anexos `RecordAttachments.tsx`**
- Upload de arquivos (Imagem 3): drag & drop + seleção
- Comparação de imagens lado a lado
- Vinculação automática: ao anexar exame no prontuário → aparece também no perfil do paciente → IA analisa automaticamente

**3.4. Assinatura Digital `DigitalSignature.tsx`**
- Painel lateral (Imagem 4): opções "Não assinar", "Certificado Instalado", "Certificado na Nuvem"
- Input de CPF para busca de certificado
- Após assinar: documento fica imutável com hash de verificação

### Fase 4: Prescrição Eletrônica Aprimorada

**4.1. Refatorar `DigitalPrescription.tsx`**
- Interface inspirada na Imagem 5: busca por medicamentos em base de dados
- Busca inteligente mostrando: nome, apresentação, tipo (Genérico/Similar/Referência), preço
- Validação de IA pré-envio: interações medicamentosas, reações adversas, PRM
- Modelos de prescrição salvos pelo profissional
- Receituário simples vs Receituário especial (controlados)
- Envio por WhatsApp ao paciente

### Fase 5: Calculadoras e Ferramentas Clínicas

**5.1. `ClinicalCalculators.tsx`**
- Curva de Crescimento (Imagem 6): gráfico OMS com percentis, input de peso/altura/perímetro cefálico
- Calculadora de IMC
- Data Provável do Parto (DPP) e Idade Gestacional (IG)
- Outras: Clearance de Creatinina, Risco Cardiovascular, Wells (TEP)

**5.2. `CIDSearch.tsx`**
- Busca de CID-10 com autocomplete
- Vinculação ao prontuário/consulta

### Fase 6: Agenda Aprimorada (Profissional + Clínica)

**6.1. Refatorar `ClinicAgenda.tsx`**
- Visual inspirado na Imagem 7: grade semanal com blocos coloridos por status
- Visualização Dia/Semana com alternância
- Lista de pacientes do dia na lateral (Imagem 8)
- Hover mostra detalhes: Status, Telefone, Convênio, Procedimento, botão "Atender"
- Busca de pacientes integrada (Imagem 9): resultado separado em "Agendados" e "Todos"

**6.2. Status de agendamento expandido**
- 5 estados (Imagem 10): Agendado, Confirmado, Aguardando Atendimento, Não Compareceu, Paciente Atendido
- Detalhes do agendamento em painel lateral com ações: Gerar Guia, Lançar Recebimento, Editar

**6.3. `WaitingList.tsx`**
- Lista de espera: pacientes aguardando horário vago
- Notificação automática quando vaga abre

**6.4. Lembretes**
- Integração com SMS/Email para lembretes de consulta (Edge Function)

### Arquivos Impactados

**Criar (~15 arquivos)**:
- `src/hooks/useUserRole.ts`
- `src/components/health/MedicalRecord.tsx`
- `src/components/health/RecordFieldsEditor.tsx`
- `src/components/health/RecordAttachments.tsx`
- `src/components/health/DigitalSignature.tsx`
- `src/components/health/ClinicalCalculators.tsx`
- `src/components/health/CIDSearch.tsx`
- `src/components/health/ClinicalDocuments.tsx`
- `src/components/health/WaitingList.tsx`
- `src/components/health/VaccineControl.tsx`
- `src/components/health/PatientTags.tsx`
- `src/components/health/MedicationSearch.tsx`
- Migração SQL (tabelas + RLS)
- Edge function para lembretes SMS/email

**Editar (~8 arquivos)**:
- `src/components/health/HealthLayout.tsx` (sidebar por perfil)
- `src/components/health/HealthDashboard.tsx` (read-only para paciente)
- `src/components/health/DigitalPrescription.tsx` (busca medicamentos + IA PRM)
- `src/components/health/ClinicAgenda.tsx` (visual iClinic)
- `src/components/health/ClinicQueue.tsx` (status expandidos)
- `src/contexts/PatientContext.tsx` (expor role)
- `src/pages/Health.tsx` (novas rotas)
- `src/hooks/useSubscription.ts` (permissões por perfil)

### Ordem de Implementação Sugerida

1. **Infraestrutura de perfis** (migração + hook + sidebar dinâmica) — base para tudo
2. **Interface read-only do paciente** — ajustes rápidos
3. **Prontuário eletrônico** — componente central
4. **Prescrição eletrônica aprimorada** — depende do prontuário
5. **Calculadoras clínicas** — módulo independente
6. **Agenda aprimorada** — refatoração visual
7. **Documentos, vacinas, tags, lista de espera** — funcionalidades complementares

Dado o volume, recomendo implementar em **blocos separados** (fases 1-2 primeiro, depois 3-4, depois 5-7).

