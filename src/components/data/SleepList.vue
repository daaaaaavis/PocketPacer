<script setup lang="ts">
import type { Sleep } from '../../data/demo'
import { codeLabel, dayLabel, hoursMinutes } from '../../lib/format'
import StackedBar from './StackedBar.vue'
import { SLEEP_CLASSES } from './colors'

defineProps<{ nights: Sleep[] }>()

const QUALITY_CLASSES: Record<string, string> = {
  EXCELLENT: 'text-accent',
  GOOD: 'text-emerald-300',
  FAIR: 'text-amber-300',
  POOR: 'text-rose-400',
}

const LEGEND = [
  { key: 'deep', label: 'Deep' },
  { key: 'light', label: 'Light' },
  { key: 'rem', label: 'REM' },
  { key: 'awake', label: 'Awake' },
] as const
</script>

<template>
  <div>
    <ul class="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
      <li v-for="l in LEGEND" :key="l.key" class="flex items-center gap-1.5">
        <span class="size-2 rounded-full" :class="SLEEP_CLASSES[l.key]" aria-hidden="true" />{{ l.label }}
      </li>
    </ul>
    <ul class="grid gap-2 lg:grid-cols-2 lg:gap-3">
      <li v-for="s in nights" :key="s.day" class="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <div class="flex items-baseline justify-between gap-3">
          <span class="text-sm text-zinc-400">{{ dayLabel(s.day) }}</span>
          <span class="tabular-nums">
            <b class="text-lg font-semibold text-zinc-50">{{ hoursMinutes(s.totalMin) }}</b>
            <span v-if="s.needMin" class="text-xs text-zinc-500"> / {{ hoursMinutes(s.needMin) }} need</span>
          </span>
        </div>
        <StackedBar
          class="mt-2"
          :segments="[
            { value: s.deepMin, class: SLEEP_CLASSES.deep, label: 'Deep' },
            { value: s.lightMin, class: SLEEP_CLASSES.light, label: 'Light' },
            { value: s.remMin, class: SLEEP_CLASSES.rem, label: 'REM' },
            { value: s.awakeMin, class: SLEEP_CLASSES.awake, label: 'Awake' },
          ]"
        />
        <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-zinc-400">
          <span v-if="s.score != null">
            Score <b class="font-semibold" :class="QUALITY_CLASSES[s.quality ?? ''] ?? 'text-zinc-200'">{{ s.score }}</b>
          </span>
          <span v-if="s.avgHr">{{ s.avgHr }} bpm</span>
          <span v-if="s.avgStress != null">stress {{ s.avgStress }}</span>
          <span v-if="s.awakeCount != null">woke {{ s.awakeCount }}×</span>
        </div>
        <p v-if="s.feedback" class="mt-1 text-xs text-zinc-500">{{ codeLabel(s.feedback) }}</p>
      </li>
    </ul>
  </div>
</template>
