

## Plan: Enhanced Vitals Dashboard with Cross-Data Charts, Clickable Cards, Period Filter Fix, and Calendar View

### Problem Summary
1. **Cross-data charts** - Need permanent charts that correlate metrics (e.g., sleep vs HR, steps vs HRV) based on AI insights
2. **Clickable indicator cards** - The colored status cards should expand to show raw data + detailed explanation
3. **Period filter broken** - Changing 7/30/90/365 days does nothing (the `period` state updates but the chart only re-filters already-fetched data; `fetchVitals` does re-fetch, but the `chartData` computation happens on the same `vitals` array which IS period-filtered -- need to verify the actual bug)
4. **Calendar view for history** - Replace the flat list with a calendar-based layout

### Technical Details

#### 1. Cross-Data Correlation Charts (new component `VitalsCrossCharts.tsx`)
Create 4 permanent chart panels that aggregate data by date and overlay multiple metrics:

- **Sono vs Frequencia Cardiaca**: `sleep_hours` + `sleep_bpm` + `waking_bpm` on same timeline (dual Y-axis)
- **Atividade vs Recuperacao**: `steps` + `hrv` (dual Y-axis showing correlation)
- **Qualidade do Sono**: `sleep_deep` + `sleep_efficiency` + `sleep_quality` stacked/overlaid
- **Sinais Cardiovasculares**: `heart_rate` + `spo2` + `resp_rate` overlaid

Each chart:
- Receives `vitals` array as prop, groups by date, computes daily averages
- Uses Recharts `ComposedChart` with dual `YAxis` for different scales
- Responds to the same `period` filter
- Auto-updates when new data is imported

#### 2. Clickable Indicator Cards (modify `VitalsInsights.tsx`)
- Wrap each indicator card in a clickable container with `useState` for `expandedIndex`
- On click, open a `Dialog` or expand inline showing:
  - Raw data table: last 10-20 readings for that metric type (queried from `vitals` prop passed down)
  - Mini sparkline chart of recent trend
  - Detailed medical explanation of the parameter (static content map per metric)
  - Reference ranges and what values mean

Changes: `VitalsInsights` needs to receive `vitals` data as a prop from `WearableVitals`.

#### 3. Fix Period Filter
The `period` state is in `fetchVitals` dependencies and filters via `.gte("recorded_at", since)`. The `chartData` derives from the fetched `vitals`. The bug is likely that `setPeriod` triggers `fetchVitals` (via `useEffect` + `useCallback` dependency), which should work. I need to check if the select is actually calling `setPeriod` correctly -- it is on line 248. The issue may be that `chartData` only shows when `chartData.length > 1`, so shorter periods may have insufficient data. 

Fix: Ensure `fetchVitals` is truly re-triggered. Move the period selector to a more prominent/global position so it affects all sections (charts, calendar, cross-charts). Add a loading indicator when period changes.

#### 4. Calendar View for History (new component `VitalsCalendar.tsx`)
Replace the flat "Historico Recente" list with a monthly calendar grid:
- Each day cell shows colored dots/icons for metrics recorded that day
- Click a day to expand and see all readings for that date
- Use a simple CSS grid (7 columns for weekdays) -- no external calendar library needed
- Navigation arrows for month forward/back
- Color-code days by data density or health status

### Files to Create/Modify

| File | Action |
|------|--------|
| `src/components/health/VitalsCrossCharts.tsx` | **Create** - 4 correlation chart panels |
| `src/components/health/VitalsCalendar.tsx` | **Create** - Calendar grid view for history |
| `src/components/health/VitalsInsights.tsx` | **Modify** - Add clickable expand with detail dialog, accept vitals prop |
| `src/components/health/WearableVitals.tsx` | **Modify** - Integrate new components, pass vitals to VitalsInsights, move period filter global, replace history list with calendar |

### Implementation Order
1. Fix period filter (quick)
2. Create `VitalsCrossCharts.tsx` with 4 correlation charts
3. Make indicator cards clickable with detail dialogs in `VitalsInsights.tsx`
4. Create `VitalsCalendar.tsx` and replace history list

