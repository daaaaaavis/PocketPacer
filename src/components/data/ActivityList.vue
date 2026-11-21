<script setup lang="ts">
import { ref } from 'vue'
import type { Activity, PlannedStep } from '../../data/demo'
import { dayLabel, effectLabel, minutes, num, pace } from '../../lib/format'
import StackedBar from './StackedBar.vue'
import { ZONE_CLASSES } from './colors'

defineProps<{ activities: Activity[] }>()

const open = ref<string | null>(null)
const keyOf = (a: Activity) => `${a.day}-${a.startHour}-${a.type}`

function stepLabel(s: PlannedStep, index: number) {
  if (s.durationType === 'REPEAT_UNTIL_STEPS_CMPLT') {
    const from = (s.durationValue ?? 0) + 1
    return `Repeat steps ${from}–${index} × ${s.repeatCount ?? '?'}`
  }
  const kind = s.intensity ? s.intensity.charAt(0) + s.intensity.slice(1).toLowerCase() : 'Step'
  if (s.durationType === 'TIME' && s.durationValue) {
    const v = s.durationValue
    return `${kind} · ${v < 90 ? `${Math.round(v)} s` : `${Math.round(v / 60)} min`}`
  }
  if (s.durationType === 'DISTANCE' && s.durationValue) return `${kind} · ${(s.durationValue / 1000).toFixed(1)} km`
  if (s.durationType === 'OPEN') return `${kind} · until lap`
  return kind
}
</script>

<template>
  <ul class="grid items-start gap-2 lg:grid-cols-2 lg:gap-3">
    <li v-for="a in activities" :key="keyOf(a)" class="rounded-xl border border-zinc-800 bg-zinc-900">
      <button
        class="w-full p-4 text-left"
        :aria-expanded="open === keyOf(a)"
        @click="open = open === keyOf(a) ? null : keyOf(a)"
      >
        <div class="flex items-baseline justify-between gap-3">
          <span class="font-medium text-zinc-50">{{ a.name }}</span>
          <span class="shrink-0 text-xs text-zinc-500">{{ dayLabel(a.day) }} · {{ a.startHour }}:00</span>
        </div>
        <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums text-zinc-300">
          <span v-if="a.distanceKm > 0"><b class="font-semibold text-zinc-100">{{ num(a.distanceKm, 2) }}</b> km</span>
          <span>{{ minutes(a.durationMin) }}</span>
          <span v-if="a.avgPaceSecPerKm">{{ pace(a.avgPaceSecPerKm) }} /km</span>
          <span v-if="a.avgHr">{{ a.avgHr }} bpm</span>
          <span
            v-if="effectLabel(a.trainingEffectLabel)"
            class="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent"
          >
            {{ effectLabel(a.trainingEffectLabel) }}
          </span>
        </div>
        <StackedBar
          v-if="a.hrZoneMin.some((z) => z > 0)"
          class="mt-3"
          :segments="a.hrZoneMin.map((v, i) => ({ value: v, class: ZONE_CLASSES[i], label: `Zone ${i + 1}` }))"
        />
      </button>

      <div v-if="open === keyOf(a)" class="border-t border-zinc-800 px-4 pb-4 pt-3 text-sm">
        <dl class="grid grid-cols-2 gap-x-4 gap-y-2 tabular-nums">
          <div><dt class="text-xs text-zinc-500">Max HR</dt><dd>{{ num(a.maxHr) }} bpm</dd></div>
          <div><dt class="text-xs text-zinc-500">Elevation gain</dt><dd>{{ num(a.elevationGainM) }} m</dd></div>
          <div v-if="a.avgGradeAdjustedPaceSecPerKm"><dt class="text-xs text-zinc-500">Grade-adjusted pace</dt><dd>{{ pace(a.avgGradeAdjustedPaceSecPerKm) }} /km</dd></div>
          <div v-if="a.avgCadenceSpm"><dt class="text-xs text-zinc-500">Cadence</dt><dd>{{ a.avgCadenceSpm }} spm</dd></div>
          <div v-if="a.avgPowerW"><dt class="text-xs text-zinc-500">Power</dt><dd>{{ a.avgPowerW }} W</dd></div>
          <div v-if="a.avgStrideCm"><dt class="text-xs text-zinc-500">Stride</dt><dd>{{ num(a.avgStrideCm) }} cm</dd></div>
          <div v-if="a.avgGroundContactMs"><dt class="text-xs text-zinc-500">Ground contact</dt><dd>{{ a.avgGroundContactMs }} ms</dd></div>
          <div v-if="a.avgVerticalOscillationCm"><dt class="text-xs text-zinc-500">Vertical oscillation</dt><dd>{{ num(a.avgVerticalOscillationCm, 1) }} cm</dd></div>
          <div><dt class="text-xs text-zinc-500">Training effect</dt><dd>{{ num(a.aerobicTrainingEffect, 1) }} aerobic · {{ num(a.anaerobicTrainingEffect, 1) }} anaerobic</dd></div>
          <div><dt class="text-xs text-zinc-500">Training load</dt><dd>{{ num(a.trainingLoad) }}</dd></div>
          <div><dt class="text-xs text-zinc-500">Body Battery</dt><dd>{{ a.bodyBatteryChange ?? '–' }}</dd></div>
          <div><dt class="text-xs text-zinc-500">Calories</dt><dd>{{ num(a.calories) }}</dd></div>
          <div v-if="a.feel != null || a.rpe != null">
            <dt class="text-xs text-zinc-500">Self-reported</dt>
            <dd>feel {{ a.feel ?? '–' }} · RPE {{ a.rpe != null ? a.rpe / 10 : '–' }}</dd>
          </div>
        </dl>

        <div v-if="a.hrZoneMin.some((z) => z > 0)" class="mt-4">
          <p class="text-xs text-zinc-500">Time in HR zones</p>
          <ul class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-zinc-300">
            <li v-for="(v, i) in a.hrZoneMin" :key="i" class="flex items-center gap-1.5">
              <span class="size-2 rounded-full" :class="ZONE_CLASSES[i]" aria-hidden="true" />Z{{ i + 1 }} {{ Math.round(v) }} min
            </li>
          </ul>
        </div>

        <div v-if="a.planned" class="mt-4">
          <p class="text-xs text-zinc-500">Planned workout: {{ a.planned.name || a.name }}</p>
          <ol class="mt-1 space-y-1">
            <li v-for="(s, i) in a.planned.steps" :key="i" class="rounded-lg bg-zinc-950 px-3 py-2">
              <span class="text-zinc-200"><span class="text-zinc-500">{{ i + 1 }}.</span> {{ stepLabel(s, i) }}</span>
              <span v-if="s.notes" class="block text-xs text-zinc-500">{{ s.notes }}</span>
            </li>
          </ol>
        </div>
      </div>
    </li>
  </ul>
</template>
