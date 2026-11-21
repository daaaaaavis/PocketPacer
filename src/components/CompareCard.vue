<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CheckIn } from '../ai/adjust'
import type { SavedResult } from '../ai/resultCache'
import type { SessionType } from '../plan/basePlan'
import SourceBadge from './SourceBadge.vue'

/** All saved AI answers for today, one row per check-in. Click a row to show it above. */
const props = defineProps<{ rows: { checkIn: CheckIn | null; saved: SavedResult | null }[]; current: CheckIn | null }>()
const emit = defineEmits<{ select: [CheckIn | null]; clear: [] }>()

const hasSaved = computed(() => props.rows.some((r) => r.saved))
const confirming = ref(false)
function clear() {
  confirming.value = false
  emit('clear')
}

const LABEL: Record<string, string> = { none: 'No check-in', great: 'Great', ok: 'OK', tired: 'Tired', sore: 'Sore' }
const TITLES: Record<SessionType, string> = {
  rest: 'Rest', easy: 'Easy', long: 'Long', strides: 'Strides', tempo: 'Tempo',
}
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/** Total model time for the run, across the first try and any retry */
function duration(s: SavedResult) {
  const ms = s.result.log.reduce((sum, a) => sum + (a.ms ?? 0), 0)
  const calls = s.result.log.length
  const secs = `${(ms / 1000).toFixed(1)} s`
  return calls > 1 ? `${secs} · ${calls} calls` : secs
}
</script>

<template>
  <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
    <div class="flex items-baseline justify-between gap-3">
      <h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">Compare check-ins</h2>
      <span v-if="!hasSaved" class="text-xs text-zinc-500">saved in this browser</span>
      <span v-else-if="!confirming" class="flex items-center gap-3 text-xs text-zinc-500">
        saved in this browser
        <button class="rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:border-zinc-500" @click="confirming = true">
          Clear
        </button>
      </span>
      <span v-else class="flex items-center gap-2 text-xs" role="group" aria-label="Confirm clearing saved answers">
        <span class="text-zinc-400">Clear all saved answers?</span>
        <button class="rounded-lg bg-rose-500/15 px-2.5 py-1 font-medium text-rose-300 hover:bg-rose-500/25" @click="clear">Yes, clear</button>
        <button class="rounded-lg px-2 py-1 text-zinc-400 hover:text-zinc-200" @click="confirming = false">Cancel</button>
      </span>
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
              <span v-if="r.saved.result.note" class="truncate">note: “{{ r.saved.result.note }}” ·</span>
              <span class="tabular-nums">{{ duration(r.saved) }}</span> · {{ time(r.saved.savedAt) }}
            </p>
          </template>
        </button>
      </li>
    </ul>
  </section>
</template>
