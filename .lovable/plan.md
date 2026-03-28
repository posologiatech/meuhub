

## Plan: Corrigir Importação ZIP + Monitoramento de Sono AutoSleep

### Diagnóstico do Bug de Importação ZIP

O problema provavel esta no fato de que o arquivo `exportar.xml` do Apple Health pode ter centenas de MB. Ao tentar descomprimir e converter para string tudo de uma vez com `JSZip.async("uint8array")` + `decodeFileText()`, o browser trava silenciosamente ou o processo falha sem erro visivel. O `try/catch` engole a falha e mostra "Nenhum registro encontrado".

### Parte 1: Corrigir Importacao ZIP (XmlVitalsImporter.tsx)

1. **Adicionar logging de debug** para identificar exatamente onde falha (tamanho do arquivo, encoding detectado, quantidade de matches do regex)
2. **Processar arquivos grandes em chunks**: ao invés de carregar o XML inteiro na memoria, ler o ZIP entry como stream e processar em blocos de ~5MB, aplicando o regex em cada bloco com overlap para nao perder records na fronteira
3. **Limitar escopo de parsing**: para o `exportar.xml`, considerar apenas os primeiros N MB (ex: 50MB) se o arquivo for muito grande, e avisar o usuario
4. **Melhorar feedback de erro**: mostrar no toast o tamanho do arquivo e quantidade de entries processadas, para o usuario saber o que aconteceu
5. **Fallback de leitura**: se `uint8array` falhar, tentar `string` diretamente via `zipEntry.async("string")`

### Parte 2: Importacao AutoSleep CSV (XmlVitalsImporter.tsx)

Adicionar parser dedicado `parseAutoSleepCsv()` que reconhece o formato de exportacao History do AutoSleep. Os campos do CSV sao:

```text
FromDate, ToDate, Bedtime, Waketime, InBed, Awake, FellAsleep, Sessions,
Asleep, AsleepAvg7, Efficiency, EfficiencyAvg7, Quality, QualityAvg7,
Deep, DeepAvg7, SleepBPM, SleepBPMAvg7, DayBPM, DayBPMAvg7,
WakingBPM, WakingBPMAvg7, HRV, HRVAvg7, SpO2Avg, SpO2Min, SpO2Max,
RespAvg, RespMin, RespMax, Apnea, Tags, Notes
```

Cada linha gera multiplos registros `ParsedVital` com os seguintes metric_types novos:

| Metric Type | Label | Unidade | Campo CSV |
|---|---|---|---|
| sleep_hours | Horas de Sono | h | Asleep |
| sleep_quality | Qualidade Sono | h | Quality |
| sleep_deep | Sono Profundo | h | Deep |
| sleep_rem | Sono REM | h | REM (se existir) |
| sleep_efficiency | Eficiencia Sono | % | Efficiency |
| sleep_bpm | FC Sono | bpm | SleepBPM |
| waking_bpm | FC Despertar | bpm | WakingBPM |
| hrv | HRV | ms | HRV |
| sleep_spo2 | SpO2 Sono | % | SpO2Avg |
| resp_rate | Freq. Respiratoria | brpm | RespAvg |
| sleep_awake | Tempo Acordado | h | Awake |

Incluir tambem as medias de 7 dias (Avg7) como registros separados com `source: "AutoSleep Avg7"`.

**Deteccao automatica**: o parser identifica o CSV do AutoSleep verificando se o header contem colunas como "Asleep", "Efficiency", "Quality", "SleepBPM".

### Parte 3: UI - Novos Metric Types (WearableVitals.tsx)

Adicionar os novos tipos de metricas ao array `metricTypes` com icones apropriados para que aparecam nos cards de resumo, grafico e historico.

### Parte 4: Deduplicacao na Importacao (XmlVitalsImporter.tsx)

Antes de inserir os registros, consultar `wearable_vitals` para verificar se ja existem registros com o mesmo `patient_id + metric_type + recorded_at`. Filtrar duplicados antes do batch insert.

### Parte 5: UI de Ajuda Atualizada

Adicionar secao "AutoSleep" no dialog de ajuda com instrucoes:
1. Abrir AutoSleep > Settings > Export > History
2. Selecionar periodo desejado
3. Exportar CSV
4. Importar o arquivo .csv neste sistema

Atualizar o `accept` do input para incluir `.csv` (ja suporta) e adicionar na lista de formatos suportados.

### Arquivos Impactados

- `src/components/health/XmlVitalsImporter.tsx` - fix ZIP + parser AutoSleep CSV + deduplicacao
- `src/components/health/WearableVitals.tsx` - novos metric types no array e UI

### Sequencia de Implementacao

1. Fix ZIP (chunks + fallback + logging)
2. Parser AutoSleep CSV
3. Novos metric types na UI
4. Deduplicacao
5. Help dialog atualizado

