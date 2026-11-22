<script setup lang="ts">
import { computed } from 'vue'
import { activeData } from '../../data/source'
import { hoursMinutes, num } from '../../lib/format'
import { byDay, dayRange, dayShort, median, rollingAverage, weeklyTotals } from '../../lib/trends'
import ChartCard from '../charts/ChartCard.vue'
import TimeChart from '../charts/TimeChart.vue'
import { CHART_COLORS, type ChartSeries } from '../charts/types'

// Read once; the page re-mounts when the data source changes (App.vue)
const data = activeData.value

const { accent, muted } = CHART_COLORS
const last = <T,>(xs: (T | null)[]) => [...xs].reverse().find((x): x is T => x != null) ?? null

// --- Weekly (calendar weeks) -----------------------------------------------------
const weeks = weeklyTotals(data)
const weekLabels = weeks.map((w) => `Week of ${dayShort(w.week.start)}${w.week.partial ? ' (so far)' : ''}`)
// Label every second week, counted back from the latest so the current week always has one
const weekAxis = weeks.map((w, i) => ((weeks.length - 1 - i) % 2 === 0 ? dayShort(w.week.start) : ''))
const current = weeks[weeks.length - 1]
const fullWeeks = weeks.filter((w) => !w.week.partial)
const avgKm = fullWeeks.reduce((s, w) => s + w.runKm, 0) / Math.max(1, fullWeeks.length)

const distanceSeries: ChartSeries[] = [
  { name: 'Running distance', kind: 'bar', color: accent, values: weeks.map((w) => Math.round(w.runKm * 10) / 10) },
]
const loadSeries: ChartSeries[] = [
  { name: 'Training load', kind: 'bar', color: accent, values: weeks.map((w) => Math.round(w.load)) },
]
const weekTable = (cols: string[], cell: (w: (typeof weeks)[number]) => string[]) => ({
  columns: ['Week of', ...cols],
  rows: [...weeks].reverse().map((w) => [dayShort(w.week.start) + (w.week.partial ? ' *' : ''), ...cell(w)]),
})

// --- Daily -------------------------------------------------------------------------
const days = dayRange(data.range.fromDay, data.range.toDay)
const dayLabels = days.map((d) => (d === 0 ? 'Today' : d === -1 ? 'Yesterday' : dayShort(d)))
const dayAxis = days.map((d) => (-d % 14 === 0 ? dayShort(d) : ''))

// Sleep in hours: single nights de-emphasised, 7-day average is the story
const sleepHours = byDay(data.sleep, days, (s) => s.totalMin / 60)
const sleepAvg = rollingAverage(sleepHours)
const sleepNeed = median(byDay(data.sleep, days, (s) => s.needMin)) ?? 480
const sleepSeries: ChartSeries[] = [
  { name: 'Night', kind: 'bar', color: muted, values: sleepHours },
  { name: '7-day average', kind: 'line', color: accent, values: sleepAvg },
]

const hrvValues = byDay(data.hrv, days, (h) => h.lastNightAvg)
const hrvSeries: ChartSeries[] = [{ name: 'HRV', kind: 'line', color: accent, values: hrvValues }]
const hrvBand = {
  name: 'Baseline',
  color: accent,
  low: byDay(data.hrv, days, (h) => h.baselineLow),
  high: byDay(data.hrv, days, (h) => h.baselineHigh),
}
const lastHrv = data.hrv[data.hrv.length - 1]

const rhrValues = byDay(data.daily, days, (d) => d.restingHr)
const rhrAvg = rollingAverage(rhrValues)
const rhrSeries: ChartSeries[] = [
  { name: 'Day', kind: 'line', color: muted, values: rhrValues },
  { name: '7-day average', kind: 'line', color: accent, values: rhrAvg },
]

const vo2Values = byDay(data.vo2max, days, (v) => v.value)
const vo2Series: ChartSeries[] = [
  { name: 'VO2 max', kind: 'line', color: accent, dots: true, connectNulls: true, values: vo2Values },
]
const vo2First = data.vo2max[0]?.value ?? null
const vo2Last = data.vo2max[data.vo2max.length - 1]?.value ?? null

const dailyTable = (cols: string[], cell: (i: number) => string[], keep: (i: number) => boolean) => ({
  columns: ['Day', ...cols],
  rows: days
    .map((_, i) => i)
    .filter(keep)
    .reverse()
    .map((i) => [dayLabels[i], ...cell(i)]),
})

const hoursFmt = (h: number) => hoursMinutes(h * 60)
const tables = computed(() => ({
  distance: weekTable(['Runs', 'Km'], (w) => [String(w.runs), num(w.runKm, 1)]),
  load: weekTable(['Load'], (w) => [num(w.load)]),
  sleep: dailyTable(['Night', '7-day avg'], (i) => [
    sleepHours[i] != null ? hoursFmt(sleepHours[i]!) : '–',
    sleepAvg[i] != null ? hoursFmt(sleepAvg[i]!) : '–',
  ], (i) => sleepHours[i] != null),
  hrv: dailyTable(['HRV', 'Baseline'], (i) => [
    num(hrvValues[i]),
    hrvBand.low[i] != null ? `${hrvBand.low[i]}–${hrvBand.high[i]}` : '–',
  ], (i) => hrvValues[i] != null),
  rhr: dailyTable(['Resting HR', '7-day avg'], (i) => [num(rhrValues[i]), num(rhrAvg[i], 1)], (i) => rhrValues[i] != null),
  vo2: dailyTable(['VO2 max'], (i) => [num(vo2Values[i], 1)], (i) => vo2Values[i] != null),
}))
</script>

<template>
  <div class="grid gap-3 lg:grid-cols-2 lg:gap-4">
    <ChartCard
      title="Weekly running distance"
      :value="`${num(current.runKm, 1)} km`"
      :sub="`this week so far · avg ${num(avgKm, 1)} km`"
      :table="tables.distance"
    >
      <TimeChart
        :labels="weekLabels"
        :axis-labels="weekAxis"
        :series="distanceSeries"
        :y-min="0"
        :format="(v) => `${num(v, 1)} km`"
        description="Column chart of running distance per week"
      />
    </ChartCard>

    <ChartCard
      title="Weekly training load"
      :value="num(current.load)"
      sub="this week so far"
      :table="tables.load"
    >
      <TimeChart
        :labels="weekLabels"
        :axis-labels="weekAxis"
        :series="loadSeries"
        :y-min="0"
        :format="(v) => num(v)"
        description="Column chart of training load per week"
      />
    </ChartCard>

    <ChartCard
      title="Sleep"
      :value="hoursFmt(last(sleepAvg) ?? 0)"
      sub="7-day average"
      :table="tables.sleep"
    >
      <TimeChart
        :labels="dayLabels"
        :axis-labels="dayAxis"
        :series="sleepSeries"
        :reference="{ name: 'Sleep need', value: sleepNeed / 60 }"
        :y-min="0"
        :format="hoursFmt"
        :tick-format="(v) => `${v}h`"
        description="Nightly sleep with 7-day average and sleep need"
      />
    </ChartCard>

    <ChartCard
      title="Heart rate variability"
      :value="`${lastHrv?.lastNightAvg ?? '–'} ms`"
      :sub="`last night · baseline ${lastHrv?.baselineLow}–${lastHrv?.baselineHigh}`"
      :table="tables.hrv"
    >
      <TimeChart
        :labels="dayLabels"
        :axis-labels="dayAxis"
        :series="hrvSeries"
        :band="hrvBand"
        :format="(v) => `${num(v)} ms`"
        description="Nightly HRV with personal baseline range"
      />
    </ChartCard>

    <ChartCard
      title="Resting heart rate"
      :value="`${num(last(rhrAvg), 1)} bpm`"
      sub="7-day average"
      :table="tables.rhr"
    >
      <TimeChart
        :labels="dayLabels"
        :axis-labels="dayAxis"
        :series="rhrSeries"
        :format="(v) => `${num(v, Number.isInteger(v) ? 0 : 1)} bpm`"
        description="Daily resting heart rate with 7-day average"
      />
    </ChartCard>

    <ChartCard
      title="VO2 max"
      :value="num(vo2Last, 1)"
      :sub="vo2First != null && vo2Last != null ? `${vo2Last - vo2First >= 0 ? '+' : ''}${num(vo2Last - vo2First, 1)} over ${Math.round(days.length / 7)} weeks` : undefined"
      :table="tables.vo2"
    >
      <TimeChart
        :labels="dayLabels"
        :axis-labels="dayAxis"
        :series="vo2Series"
        :format="(v) => num(v, 1)"
        description="Running VO2 max estimates over time"
      />
    </ChartCard>
  </div>
</template>
