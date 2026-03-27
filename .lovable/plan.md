

## Reestruturação de Acessos por Perfil

### Hierarquia e Fluxo de Cadastro

```text
CLÍNICA (cadastra médicos)
   └── MÉDICO (cadastra pacientes, atende)
         └── PACIENTE (somente visualiza seus dados)
```

### O que cada perfil vê (exclusivamente)

**Paciente** -- Somente leitura, sem cadastro de nada:
- Dashboard de saúde (Health Score, Avatar, Alertas IA)
- Consultas (visualizar + agendar)
- Exames laboratoriais (visualizar + IA analisa)
- Exames de imagem (visualizar + IA analisa)
- Prescrições (visualizar + IA orienta)
- Triagem IA
- Chat IA

**Médico (Profissional)** -- Somente atendimento clínico:
- Agenda
- Fila de atendimento
- Prontuário eletrônico
- Prescrição eletrônica
- Cadastro de pacientes
- Documentos clínicos (atestados, laudos)
- Calculadoras médicas
- Exames (upload/visualização)
- Triagem

**Clínica (Admin)** -- Somente gestão, sem ferramentas clínicas:
- Dashboard de gestão (métricas, ocupação)
- Cadastro de médicos/equipe
- Lista de espera
- Analytics / Relatórios
- Configurações da clínica
- LGPD / Compliance
- Planos e faturamento

### Mudanças Necessárias

#### 1. Refatorar `HealthLayout.tsx`
- Remover itens compartilhados entre perfis (Plataforma, Integrações, etc.)
- Cada perfil terá sidebar 100% distinta
- **Paciente**: sem seletor de paciente (ele é o paciente), sem botões de edição
- **Médico**: seletor de paciente para atendimento, ferramentas clínicas apenas
- **Clínica**: sem seletor de paciente, apenas gestão

#### 2. Refatorar `useUserRole.ts`
- Atualizar permissões do `clinic_admin` para remover capacidades clínicas diretas (canPrescribe=false, canEditRecords=false)
- Adicionar novas permissões: `canManageClinic`, `canRegisterProfessionals`, `canRegisterPatients` (médico only)

#### 3. Criar dashboards específicos por perfil
- **Paciente**: Dashboard atual (Health Score + resumo saúde)
- **Médico**: Dashboard com agenda do dia, próximos pacientes, atendimentos pendentes
- **Clínica**: Dashboard com métricas de gestão (total pacientes, consultas do dia, ocupação, faturamento)

#### 4. Refatorar rotas (`Health.tsx`)
- Adicionar guard de permissão por rota (redirecionar para dashboard se acessar rota não autorizada)
- Remover rotas desnecessárias por perfil

#### 5. Ajustar componentes existentes
- `PatientForm.tsx`: visível apenas para médico (cadastro)
- `ProfessionalsList.tsx`: visível apenas para clínica (cadastro de médicos)
- `AppointmentsList.tsx`: paciente vê read-only; médico gerencia
- `LabExams/ImagingExams`: paciente sem upload/edição; médico com tudo
- `HealthDashboard.tsx`: renderizar conteúdo diferente por perfil

#### 6. Remover seções genéricas do sidebar
- Remover "Plataforma" (Portal Profissional, Planos, Documentação) do sidebar padrão
- Remover "Integrações" do sidebar (mover para admin da clínica se necessário)
- Remover "Hospital" que aparece para todos (mover para clínica enterprise)

### Arquivos Impactados

- **Editar**: `src/hooks/useUserRole.ts` (permissões distintas)
- **Editar**: `src/components/health/HealthLayout.tsx` (sidebars 100% separadas)
- **Editar**: `src/components/health/HealthDashboard.tsx` (3 dashboards por perfil)
- **Editar**: `src/pages/Health.tsx` (route guards)
- **Editar**: `src/components/health/AppointmentsList.tsx` (read-only para paciente)
- **Editar**: `src/components/health/LabExams.tsx` (read-only para paciente)
- **Editar**: `src/components/health/ImagingExams.tsx` (read-only para paciente)
- **Editar**: `src/components/health/Prescriptions.tsx` (read-only para paciente)

