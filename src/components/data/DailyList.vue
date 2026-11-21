<script setup lang="ts">
import type { Daily } from '../../data/demo'
import { codeLabel, dayLabel, num } from '../../lib/format'

defineProps<{ days: Daily[] }>()
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
    <table class="w-full text-sm tabular-nums">
      <thead class="text-left text-xs text-zinc-500">
        <tr>
          <th scope="col" class="px-3 py-2 font-medium">Day</th>
          <th scope="col" class="px-2 py-2 text-right font-medium">Steps</th>
          <th scope="col" class="px-2 py-2 text-right font-medium">Stress</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Intensity</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in days" :key="d.day" class="border-t border-zinc-800">
          <td class="px-3 py-2 text-zinc-400">{{ dayLabel(d.day) }}</td>
          <td
            class="px-2 py-2 text-right"
            :class="d.steps != null && d.stepGoal != null && d.steps >= d.stepGoal ? 'text-accent' : 'text-zinc-200'"
          >
            {{ num(d.steps) }}
          </td>
          <td class="px-2 py-2 text-right text-zinc-300" :title="codeLabel(d.stressQualifier)">{{ d.stressAvg ?? '–' }}</td>
          <td class="px-3 py-2 text-right text-zinc-300">
            {{ (d.intensityMinModerate ?? 0) + (d.intensityMinVigorous ?? 0) * 2 }} min
          </td>
        </tr>
      </tbody>
    </table>
    <p class="border-t border-zinc-800 px-3 py-2 text-xs text-zinc-500">
      Highlighted steps = goal reached. Stress 0–100. Intensity minutes count vigorous minutes twice.
    </p>
  </div>
</template>
