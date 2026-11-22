<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AdjustResult, CheckIn } from '../ai/adjust'
import { CHECK_IN_ORDER, clearAll, loadResult, saveResult, type SavedResult } from '../ai/resultCache'
import AdjustCard from '../components/AdjustCard.vue'
import AfterAiCard from '../components/AfterAiCard.vue'
import CompareCard from '../components/CompareCard.vue'
import PlanCard from '../components/PlanCard.vue'
import { demo } from '../data/demo'
import { planToday } from '../plan/basePlan'
import { planForSlot, runSlots, type RunSlot } from '../plan/timing'
import { aiTone } from '../lib/tone'

const basePlan = planToday(demo)
const hour = new Date().getHours()
const slot = ref<RunSlot>(hour < 5 || hour >= 17 ? 'evening' : hour >= 12 ? 'midday' : 'morning')
const checkIn = ref<CheckIn | null>(null)
const plan = computed(() => planForSlot(basePlan, slot.value, checkIn.value))
const note = ref('')
const busy = ref(false)
// The result for the selected check-in: a saved one, or the one just generated
const current = ref<SavedResult | null>(loadResult(plan.value, null, null, aiTone.value))
const loadComparisons = () => CHECK_IN_ORDER.map(c => ({ checkIn: c, saved: loadResult(planForSlot(basePlan, slot.value, c), c, note.value, aiTone.value) }))
const all = ref(loadComparisons())

// Show the saved answer for this check-in and note, if there is one
watch([checkIn, note, plan, aiTone], ([c, n, p, tone]) => {
  current.value = loadResult(p, c, n, tone)
  all.value = loadComparisons()
})

function onClear() {
  clearAll()
  current.value = null
  all.value = loadComparisons()
}

function onResult(result: AdjustResult) {
  const saved = saveResult(plan.value, checkIn.value, note.value, result, result.input.response_tone)
  current.value = result.input.response_tone === aiTone.value ? saved : loadResult(plan.value, checkIn.value, note.value, aiTone.value)
  all.value = loadComparisons()
}
</script>

<template>
  <div>
    <h1 class="mb-4 text-2xl font-bold text-zinc-50">Today's run</h1>
    <fieldset :disabled="busy" class="mb-4">
      <legend class="mb-2 text-sm font-semibold text-zinc-200">When would you like to run?</legend>
      <div class="grid grid-cols-3 gap-2">
        <button v-for="s in runSlots" :key="s" type="button" :aria-pressed="slot === s" @click="slot = s" class="rounded-xl border px-2 py-3 text-sm capitalize disabled:opacity-50" :class="slot === s ? 'border-accent bg-accent/10 text-accent' : 'border-zinc-700 text-zinc-300'">{{ s }}</button>
      </div>
      <p class="mt-2 text-xs text-zinc-400">One workout for today. Distance adjusts for time and how you feel; midday and evening use easy effort.</p>
    </fieldset>
    <div class="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
      <PlanCard :plan="plan" />
      <div class="space-y-4">
        <AdjustCard
          v-model:check-in="checkIn"
          v-model:note="note"
          :plan="plan"
          :has-saved="!!current"
          @result="onResult"
          @busy="busy = $event"
        />
        <AfterAiCard :plan="plan" :result="busy ? null : current?.result ?? null" :saved-at="current?.savedAt ?? null" :busy="busy" />
        <CompareCard :rows="all" :current="checkIn" @select="checkIn = $event" @clear="onClear" />
      </div>
    </div>
  </div>
</template>
