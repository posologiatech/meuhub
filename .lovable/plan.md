

## Plano: Importador CSV Inteligente Multi-Fonte

### Problema Atual
Quando um CSV que **nao** e do AutoSleep e importado, o sistema cai no parser de ECG (`parseEcgCsv`) que so extrai frequencia cardiaca. CSVs de outros apps (Oura, Garmin, Fitbit, Health Mate, etc.) sao ignorados ou mal interpretados.

### Solucao

Criar um **parser CSV generico inteligente** que analisa os cabecalhos de qualquer CSV e mapeia automaticamente as colunas para as metricas vitais corretas.

### Mudancas Tecnicas

**Arquivo: `src/components/health/XmlVitalsImporter.tsx`**

1. **Novo parser `parseGenericCsv`**: Substitui o fallback para `parseEcgCsv`. Funciona assim:
   - Detecta delimitador automaticamente (`;`, `,`, `\t`)
   - Identifica a coluna de data/hora por aliases (`date`, `timestamp`, `time`, `data`, `ISO8601`, `datetime`, etc.)
   - Para cada coluna restante, tenta mapear o cabecalho a uma metrica vital usando um dicionario extenso de aliases em PT/EN cobrindo apps populares:
     - **FC**: `heart_rate`, `hr`, `bpm`, `pulse`, `frequencia cardiaca`, `avg_hr`, `resting_hr`, `average_heart_rate`
     - **Passos**: `steps`, `passos`, `step_count`, `total_steps`
     - **Peso**: `weight`, `peso`, `body_weight`, `mass`
     - **Sono**: `sleep`, `total_sleep`, `duration`, `asleep`, `sleep_duration`
     - **SpO2**: `spo2`, `oxygen`, `blood_oxygen`, `oxigenio`
     - **Temperatura**: `temperature`, `temp`, `temperatura`, `body_temp`
     - **Glicemia**: `glucose`, `blood_glucose`, `glicemia`, `blood_sugar`
     - **PA**: `systolic`, `diastolic`, `blood_pressure`, `pressao`
     - **HRV**: `hrv`, `heart_rate_variability`, `rmssd`, `sdnn`
     - **Resp**: `respiratory_rate`, `resp_rate`, `breathing_rate`, `respiracao`
     - **Calorias**: (log mas nao salva, ou salva como metrica futura)
   - Extrai o `source` do nome do arquivo ou de uma coluna `source`/`app`/`device`
   - Aplica sanitizacao de valores (mesma logica existente)
   - Suporta valores com virgula decimal (PT locale)

2. **Atualizar `parseFileContent`**: O fluxo de CSV passa a ser:
   - Se `isAutoSleepCsv` -> `parseAutoSleepCsv` (mantido, ja funciona bem)
   - Senao -> `parseGenericCsv` (novo, substitui `parseEcgCsv`; o parser generico tambem captura ECG)

3. **Melhorar deteccao do AutoSleep**: Manter `isAutoSleepCsv` como esta, pois o parser dedicado e mais preciso para esse formato.

4. **UI - Fonte do arquivo**: No dialogo de preview (apos parse), mostrar um badge com a fonte detectada (ex: "AutoSleep", "Oura", "Garmin", "CSV Generico") para o usuario confirmar visualmente.

### Fluxo do Usuario
1. Clica em "Importar" e seleciona qualquer CSV (de qualquer app)
2. O sistema detecta o delimitador, encontra a coluna de data, e mapeia colunas automaticamente
3. Preview mostra metricas encontradas com badge da fonte
4. Usuario confirma e os dados sao salvos no `wearable_vitals`

### Arquivos Modificados
- `src/components/health/XmlVitalsImporter.tsx` (novo parser generico + ajuste no router)

