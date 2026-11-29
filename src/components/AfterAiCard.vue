<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { SYSTEM_PROMPT, type AdjustResult } from '../ai/adjust'
import type { AiRoute } from '../ai/hybrid'
import type { BasePlan, SessionType } from '../plan/basePlan'
import { runAnyway, type RunAnyway, type Session } from '../plan/safety'
import SourceBadge from './SourceBadge.vue'

/** "After AI" block: the final session, plus (dev server only) debug details of how it came about. */
/** route: where the running request is expected to run (null when idle) */
const props = defineProps<{ plan: BasePlan; result: AdjustResult | null; savedAt: string | null; route: AiRoute | null }>()

// Debug details only on `npm run dev`; production builds leave them out
const showDebug = import.meta.env.DEV

const TITLES: Record<SessionType, string> = {
  rest: 'Rest day',
  easy: 'Easy run',
  long: 'Long run',
  strides: 'Easy run with strides',
  tempo: 'Tempo run',
}

const label = (s: { sessionType: SessionType; distanceKm: number }) =>
  `${TITLES[s.sessionType]}${s.distanceKm > 0 ? `, ${s.distanceKm} km` : ''}`

const changed = computed(() => {
  const r = props.result
  return !!r && (r.session.sessionType !== props.plan.sessionType || r.session.distanceKm !== props.plan.distanceKm)
})

// "Run anyway": only on a planned rest day whose answer is still rest. Decided in code, not by the AI.
const restDay = computed(() => props.plan.sessionType === 'rest' && props.result?.session.sessionType === 'rest')
// The athlete asked to run but code kept the rest day: say why, in fixed words
const askedToRun = computed(() => restDay.value && props.result?.noteType === 'wants_more' && !!props.result.restBlocker)
const chosen = ref<RunAnyway | null>(null)
watch(() => props.result, () => { chosen.value = null })
function chooseRun() {
  const r = props.result
  if (!r) return
  chosen.value = runAnyway(props.plan, {
    thunderstorm: r.thunderstorm ?? false,
    illnessOrPain: r.noteType === 'illness_or_pain',
    restWhy: r.restBlocker ?? null,
  })
}

/** Did the safety rules change the AI's proposal? */
const safetyChanged = (p: Session | null, s: Session) =>
  !!p && (p.sessionType !== s.sessionType || p.distanceKm !== s.distanceKm)

function pretty(text: string | null) {
  if (text == null) return '(no response)'
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}
</script>

<template>
  <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5" aria-live="polite">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">After AI</h2>
      <span v-if="result?.kind === 'ai'" class="flex items-center gap-2 text-xs text-zinc-500">
        <SourceBadge :source="result.source!" />
        {{ (result.ms! / 1000).toFixed(1) }} s
        <span v-if="savedAt" :title="savedAt">· saved {{ new Date(savedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) }}</span>
      </span>
      <span v-else-if="result" class="rounded-full bg-zinc-800 px-2.5 py-1 text-xs text-zinc-400">No AI</span>
    </div>

    <div v-if="route" class="mt-4 flex items-start gap-3 text-sm text-zinc-400" role="status">
      <svg class="mt-0.5 size-5 shrink-0 animate-spin text-accent motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.2" stroke-width="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
      </svg>
      <span v-if="route === 'device'">
        <span class="text-zinc-200">Running on this device</span> (Gemini Nano)…
        <span class="block text-xs text-zinc-500">Nothing leaves your device. The first answer can take about 10 seconds while the model starts.</span>
      </span>
      <span v-else>
        <span class="text-zinc-200">Running in the cloud</span> (Gemini)…
        <span class="block text-xs text-zinc-500">On-device AI isn't available here, so a summary of your plan goes to cloud Gemini.</span>
      </span>
    </div>
    <p v-else-if="!result" class="mt-3 text-sm text-zinc-500">
      Pick how you feel and tap “Adjust with AI”. The adjusted session appears here and is saved, so you can switch check-ins without regenerating.
    </p>

    <template v-else>
      <p class="mt-3 text-xs font-medium uppercase tracking-wide" :class="changed ? 'text-accent' : 'text-zinc-500'">
        {{ result.kind === 'fallback' ? 'No usable AI answer: plan with safety rules' : changed ? 'Adjusted' : 'Plan kept' }}
      </p>
      <div class="mt-1 flex items-baseline justify-between gap-3">
        <p class="text-2xl font-bold text-zinc-50">{{ TITLES[result.session.sessionType] }}</p>
        <p v-if="result.session.distanceKm > 0" class="text-2xl font-bold text-accent">{{ result.session.distanceKm }} km</p>
      </div>
      <p v-if="changed" class="text-xs text-zinc-500">was: {{ label(plan) }}</p>
      <p v-if="result.session.sessionType !== 'rest'" class="mt-2 text-sm text-zinc-300">
        {{ result.session.targetPaceOrEffort }}
      </p>
      <p class="mt-2 text-sm text-zinc-100">{{ result.session.reason }}</p>
      <p v-if="result.reasonByCode" class="mt-2 text-xs text-zinc-400">The AI's wording could not be used, so this explanation was written by the app and may not match your selected tone.</p>
      <p v-if="askedToRun" class="mt-2 text-xs text-zinc-400">
        You asked to run, but no extra run is offered today: {{ result.restBlocker }}.
      </p>

      <!-- Run anyway (planned rest day only; the athlete's own choice, worked out in code) -->
      <div v-if="restDay" class="mt-4 border-t border-zinc-800 pt-4">
        <button
          v-if="!chosen"
          type="button"
          class="cursor-pointer rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 hover:border-zinc-500"
          @click="chooseRun"
        >
          Run anyway
        </button>
        <p v-else-if="!chosen.ok" class="text-sm text-amber-200" role="status">{{ chosen.why }}</p>
        <div v-else role="status">
          <p class="text-xs font-medium uppercase tracking-wide text-amber-300">Your choice</p>
          <div class="mt-1 flex items-baseline justify-between gap-3">
            <p class="text-xl font-bold text-zinc-50">Easy run</p>
            <p class="text-xl font-bold text-zinc-200">{{ chosen.session.distanceKm }} km</p>
          </div>
          <p class="mt-2 text-sm text-zinc-300">{{ chosen.session.targetPaceOrEffort }}</p>
          <p class="mt-2 text-sm text-zinc-100">Keep it short and relaxed, and stop if anything feels off.</p>
          <p class="mt-1 text-xs text-zinc-400">{{ chosen.why }}</p>
          <button type="button" class="mt-3 cursor-pointer text-xs text-zinc-400 underline hover:text-zinc-200" @click="chosen = null">
            Back to the rest day
          </button>
        </div>
      </div>

      <!-- Debug (dev server only) -->
      <div v-if="showDebug" class="mt-4 space-y-2 border-t border-zinc-800 pt-3 text-xs">
        <p class="font-medium uppercase tracking-wide text-zinc-500">Debug</p>

        <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-zinc-400">
          <dt class="text-zinc-500">Before AI</dt>
          <dd>{{ label(plan) }}</dd>
          <template v-if="result.proposal">
            <dt class="text-zinc-500">AI proposed</dt>
            <dd>{{ label(result.proposal) }}</dd>
          </template>
          <dt class="text-zinc-500">After safety</dt>
          <dd :class="safetyChanged(result.proposal, result.session) ? 'text-amber-300' : ''">
            {{ label(result.session) }}{{ safetyChanged(result.proposal, result.session) ? ' (changed by safety rules)' : '' }}
          </dd>
          <template v-if="result.proposal && result.proposal.targetPaceOrEffort !== result.session.targetPaceOrEffort">
            <dt class="text-zinc-500">AI's target</dt>
            <dd class="text-zinc-500">“{{ result.proposal.targetPaceOrEffort }}” (replaced by your computed targets)</dd>
          </template>
          <template v-if="result.reasonByCode">
            <dt class="text-zinc-500">Reason</dt>
            <dd class="text-amber-300">written by code: the AI's choice was kept, its wording was rejected twice</dd>
          </template>
          <dt class="text-zinc-500">Attempts</dt>
          <dd>{{ result.log.length }} of 2</dd>
          <template v-if="result.error">
            <dt class="text-zinc-500">Error</dt>
            <dd class="break-words text-rose-300">{{ result.error }}</dd>
          </template>
        </dl>

        <div>
          <p class="text-zinc-500">Limits given to the AI (readiness: {{ result.readiness }})</p>
          <p class="mt-1 text-zinc-400">
            Types: {{ result.bounds.allowedTypes.join(', ') }} · distance {{ result.bounds.minKm }}–{{ result.bounds.maxKm }} km
            <span v-if="result.note"> (no minimum: there is a note)</span>
          </p>
          <p class="mt-1 text-zinc-500">Typical: {{ result.bounds.typical.join(' · ') }}</p>
          <p v-if="result.note" class="mt-1 text-zinc-400">
            Note: “{{ result.note }}”<span v-if="result.noteType"> · AI read it as <b class="font-medium text-zinc-200">{{ result.noteType.replace(/_/g, ' ') }}</b></span>
          </p>
          <p v-if="result.clamped" class="mt-1 text-amber-300">Distance was outside the limits twice; code moved it inside.</p>
        </div>

        <ul v-if="result.safetyNotes.length" class="space-y-1 text-amber-300">
          <li v-for="n in result.safetyNotes" :key="n">Safety rule: {{ n }}</li>
        </ul>

        <details v-for="(a, i) in result.log" :key="i">
          <summary class="select-none text-zinc-500 hover:text-zinc-300">
            Attempt {{ i + 1 }}: raw model answer
            <span :class="a.error ? 'text-rose-300' : 'text-emerald-300'">{{ a.error ? '(rejected)' : '(accepted)' }}</span>
          </summary>
          <p v-if="a.error" class="mt-1 break-words text-rose-300">{{ a.error }}</p>
          <pre class="mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-400">{{ pretty(a.text) }}</pre>
        </details>

        <details>
          <summary class="select-none text-zinc-500 hover:text-zinc-300">Input sent to the model</summary>
          <pre class="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-400">{{ JSON.stringify(result.input, null, 2) }}</pre>
        </details>

        <details>
          <summary class="select-none text-zinc-500 hover:text-zinc-300">System prompt</summary>
          <pre class="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-400">{{ SYSTEM_PROMPT }}</pre>
        </details>
      </div>
    </template>
  </section>
</template>
