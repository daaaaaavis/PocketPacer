<script setup lang="ts">
import { computed } from 'vue'
import type { Daily, Hrv } from '../../data/demo'
import { dayLabel } from '../../lib/format'

const props = defineProps<{ hrv: Hrv[]; daily: Daily[] }>()

/** One row per day: HRV from the HRV feed, resting HR and Body Battery from daily summaries. */
const rows = computed(() => {
  const byDay = new Map(props.daily.map((d) => [d.day, d]))
  return props.hrv.map((h) => ({ ...h, d: byDay.get(h.day) }))
})

function inBaseline(h: Hrv) {
  if (h.lastNightAvg == null || h.baselineLow == null || h.baselineHigh == null) return null
  return h.lastNightAvg >= h.baselineLow && h.lastNightAvg <= h.baselineHigh
}
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
    <table class="w-full text-sm tabular-nums">
      <thead class="text-left text-xs text-zinc-500">
        <tr>
          <th scope="col" class="px-3 py-2 font-medium">Day</th>
          <th scope="col" class="px-2 py-2 text-right font-medium">HRV</th>
          <th scope="col" class="px-2 py-2 text-right font-medium">Baseline</th>
          <th scope="col" class="px-2 py-2 text-right font-medium">RHR</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Battery</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.day" class="border-t border-zinc-800">
          <td class="px-3 py-2 text-zinc-400">{{ dayLabel(r.day) }}</td>
          <td
            class="px-2 py-2 text-right font-semibold"
            :class="inBaseline(r) === false ? 'text-amber-300' : 'text-zinc-100'"
            :title="r.status ?? undefined"
          >
            {{ r.lastNightAvg ?? '–' }}
          </td>
          <td class="px-2 py-2 text-right text-xs text-zinc-500">
            {{ r.baselineLow != null ? `${r.baselineLow}–${r.baselineHigh}` : '–' }}
          </td>
          <td class="px-2 py-2 text-right text-zinc-300">{{ r.d?.restingHr ?? '–' }}</td>
          <td class="px-3 py-2 text-right text-zinc-300">
            {{ r.d?.bodyBatteryMax != null ? `${r.d.bodyBatteryMin}–${r.d.bodyBatteryMax}` : '–' }}
          </td>
        </tr>
      </tbody>
    </table>
    <p class="border-t border-zinc-800 px-3 py-2 text-xs text-zinc-500">
      HRV in ms (last night). Amber = outside the personal baseline. RHR = resting heart rate.
    </p>
  </div>
</template>
