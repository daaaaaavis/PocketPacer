<script setup lang="ts">
import type { CheckIn } from '../ai/adjust'
import type { SavedResult } from '../ai/resultCache'
import type { SessionType } from '../plan/basePlan'
import SourceBadge from './SourceBadge.vue'

/** All saved AI answers for today, one row per check-in. Click a row to show it above. */
defineProps<{ rows: { checkIn: CheckIn | null; saved: SavedResult | null }[]; current: CheckIn | null }>()
const emit = defineEmits<{ select: [CheckIn | null] }>()

const LABEL: Record<string, string> = { none: 'No check-in', great: 'Great', ok: 'OK', tired: 'Tired', sore: 'Sore' }
const TITLES: Record<SessionType, string> = {
  rest: 'Rest', easy: 'Easy', long: 'Long', strides: 'Strides', tempo: 'Tempo',
}
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
    <div class="flex items-baseline justify-between gap-3">
      <h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">Compare check-ins</h2>
      <span class="text-xs text-zinc-500">saved in this browser</span>
    </div>
    <ul class="mt-3 divide-y divide-zinc-800">
      <li v-for="r in rows" :key="r.checkIn ?? 'none'">
        <button
          class="w-full rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-zinc-800/60"
          :class="r.checkIn === current ? 'bg-zinc-800/60' : ''"
          :aria-current="r.checkIn === current ? 'true' : undefined"
          @click="emit('select', r.checkIn)"
        >
          <div class="flex items-baseline justify-between gap-3 text-sm">
            <span class="font-medium" :class="r.checkIn === current ? 'text-accent' : 'text-zinc-200'">
              {{ LABEL[r.checkIn ?? 'none'] }}
            </span>
            <span v-if="r.saved" class="tabular-nums text-zinc-100">
              {{ TITLES[r.saved.result.session.sessionType] }}{{ r.saved.result.session.distanceKm ? ` ${r.saved.result.session.distanceKm} km` : '' }}
            </span>
            <span v-else class="text-zinc-600">not generated</span>
          </div>
          <template v-if="r.saved">
            <p class="mt-1 text-xs text-zinc-400">{{ r.saved.result.session.reason }}</p>
            <p class="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
              <SourceBadge v-if="r.saved.result.source" :source="r.saved.result.source" />
              option {{ r.saved.result.chosenOption }} of {{ r.saved.result.options.length }} · {{ time(r.saved.savedAt) }}
            </p>
          </template>
        </button>
      </li>
    </ul>
  </section>
</template>
