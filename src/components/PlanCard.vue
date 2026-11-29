<script setup lang="ts">
import { computed } from 'vue'
import { weatherIcon, weatherSignals, type Weather } from '../data/weather'
import type { BasePlan, PlanStep } from '../plan/basePlan'
import { hoursMinutes, pace } from '../lib/format'

const props = defineProps<{ plan: BasePlan; weather: Weather | null | 'loading'; runHour: Date }>()

const forecast = computed(() => (props.weather && props.weather !== 'loading' ? weatherSignals(props.weather) : null))
const weatherDetail = computed(() => forecast.value?.summary.replace(/^\d\d:\d\d in .*?: /, '') ?? '')
const hourText = computed(() => props.runHour.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))

const s = computed(() => props.plan.stats)

function stepText(st: PlanStep) {
  if (st.kind === 'strides') return `${st.repeats} × ${st.seconds} s strides`
  const name = { warmup: 'Warm-up', run: 'Run', tempo: 'Tempo', cooldown: 'Cool-down' }[st.kind]
  return `${name} · ${st.distanceKm} km`
}

const facts = computed(() => {
  const st = s.value
  const out: { label: string; value: string; note?: string; flag?: boolean }[] = [
    { label: 'This week', value: `${st.weekToDateKm} / ${st.weeklyTargetKm} km`, note: st.comebackWeek ? `comeback week · usual ${st.usualWeeklyKm} km` : `usual ${st.usualWeeklyKm} km · cap ${st.weeklyCapKm} km (+10%)` },
    { label: 'Last 7 days', value: `${st.last7DaysKm} km` },
    {
      label: 'Last hard session',
      value: st.daysSinceHard == null ? 'none recently' : st.daysSinceHard === 1 ? 'yesterday' : `${st.daysSinceHard} days ago`,
    },
  ]
  if (st.hrvLastNight != null) {
    out.push({
      label: 'HRV last night',
      value: `${st.hrvLastNight} ms`,
      note: st.hrvBaseline ? `baseline ${st.hrvBaseline.low}–${st.hrvBaseline.high}` : undefined,
      flag: st.hrvBelowBaselineNights > 0,
    })
  }
  if (st.sleepLastNightMin != null) {
    out.push({
      label: 'Sleep last night',
      value: hoursMinutes(st.sleepLastNightMin),
      note: st.sleepNeedMin ? `need ${hoursMinutes(st.sleepNeedMin)}` : undefined,
      flag: st.sleepNeedMin != null && st.sleepLastNightMin < st.sleepNeedMin - 60,
    })
  }
  if (st.restingHr != null) {
    out.push({
      label: 'Resting HR',
      value: `${st.restingHr} bpm`,
      note: st.restingHrAvg28d != null ? `28-day avg ${st.restingHrAvg28d}` : undefined,
      flag: st.restingHrAvg28d != null && st.restingHr >= st.restingHrAvg28d + 3,
    })
  }
  return out
})
</script>

<template>
  <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">Planned session</h2>
      <span class="rounded-full bg-zinc-800 px-2.5 py-1 text-xs text-zinc-400">Before AI adjustment</span>
    </div>

    <div class="mt-3 flex items-baseline justify-between gap-3">
      <p class="text-2xl font-bold text-zinc-50">{{ plan.title }}</p>
      <p v-if="plan.distanceKm > 0" class="text-2xl font-bold text-accent">{{ plan.distanceKm }} km</p>
    </div>

    <dl v-if="plan.sessionType !== 'rest'" class="mt-3 space-y-1.5 text-sm">
      <div v-if="plan.targetHr" class="flex justify-between gap-3">
        <dt class="text-zinc-500">Heart rate</dt>
        <dd class="text-right text-zinc-200">
          Zone {{ plan.targetZones!.low === plan.targetZones!.high ? plan.targetZones!.low : `${plan.targetZones!.low}–${plan.targetZones!.high}` }}
          · {{ plan.targetHr.low }}–{{ plan.targetHr.high }} bpm
        </dd>
      </div>
      <div v-if="plan.targetPace" class="flex justify-between gap-3">
        <dt class="text-zinc-500">Pace</dt>
        <dd class="text-right text-zinc-200">
          {{ plan.paceEstimated ? '≈ ' : '' }}{{ pace(plan.targetPace.low) }}–{{ pace(plan.targetPace.high) }} /km
        </dd>
      </div>
    </dl>
    <p v-if="plan.targetPace && s.paceModel" class="mt-1 text-xs text-zinc-500">
      Pace follows the heart-rate target, from your last {{ s.paceModel.runs }} runs
      (about {{ Math.abs(s.paceModel.slopeSecPerBpm).toFixed(1) }} s/km per bpm).
      <template v-if="plan.paceEstimated">
        You've rarely run this easy (your runs averaged {{ s.paceModel.hrMin }}–{{ s.paceModel.hrMax }} bpm), so it's an estimate:
        let heart rate lead.
      </template>
    </p>
    <p class="mt-2 text-sm text-zinc-400">{{ plan.effort }}</p>

    <div class="mt-4 rounded-lg bg-zinc-950 px-3 py-2.5 text-sm" aria-live="polite">
      <p class="text-xs text-zinc-500">Weather at {{ hourText }} (device time)</p>
      <p v-if="weather === 'loading'" class="mt-0.5 text-zinc-500">Loading forecast…</p>
      <p v-else-if="!forecast" class="mt-0.5 text-zinc-500">Forecast unavailable: the AI will plan without it.</p>
      <template v-else>
        <p v-if="weather" class="mt-1 flex items-start gap-2 text-zinc-200">
          <span class="text-xl leading-none" aria-hidden="true">{{ weatherIcon(weather.code) }}</span>
          <span><span class="font-medium">{{ weather.city.split(',')[0] }}</span>: {{ weatherDetail }}</span>
        </p>
        <p v-for="w in forecast.warnings" :key="w" class="mt-1 flex items-start gap-1.5 text-xs text-amber-300">
          <span class="mt-1 size-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />{{ w }}
        </p>
      </template>
    </div>

    <ol v-if="plan.steps.length > 1" class="mt-3 space-y-1">
      <li v-for="(st, i) in plan.steps" :key="i" class="rounded-lg bg-zinc-950 px-3 py-2 text-sm">
        <span class="text-zinc-200">{{ stepText(st) }}</span>
        <span class="block text-xs text-zinc-500">{{ st.note }}</span>
      </li>
    </ol>

    <div class="mt-4">
      <p class="text-xs font-medium text-zinc-500">Why</p>
      <ul class="mt-1 list-disc space-y-1 pl-4 text-sm text-zinc-300 marker:text-zinc-600">
        <li v-for="r in plan.reasons" :key="r">{{ r }}</li>
      </ul>
    </div>

    <dl class="mt-4 grid grid-cols-2 gap-2">
      <div v-for="f in facts" :key="f.label" class="rounded-lg bg-zinc-950 px-3 py-2">
        <dt class="text-xs text-zinc-500">{{ f.label }}</dt>
        <dd class="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-zinc-100">
          <span v-if="f.flag" class="size-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
          {{ f.value }}
          <span v-if="f.flag" class="sr-only">(worth noting)</span>
        </dd>
        <dd v-if="f.note" class="text-xs text-zinc-500">{{ f.note }}</dd>
      </div>
    </dl>
    <p v-if="facts.some((f) => f.flag)" class="mt-2 flex items-center gap-1.5 text-xs text-zinc-500">
      <span class="size-1.5 rounded-full bg-amber-400" aria-hidden="true" />
      Outside your usual range. The AI adjustment will take this into account.
    </p>
  </section>
</template>
