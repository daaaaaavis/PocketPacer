<script setup lang="ts">
import { ref, watch } from 'vue'
import type { AdjustResult, CheckIn } from '../ai/adjust'
import { clearAll, loadAll, loadResult, saveResult, type SavedResult } from '../ai/resultCache'
import AdjustCard from '../components/AdjustCard.vue'
import AfterAiCard from '../components/AfterAiCard.vue'
import CompareCard from '../components/CompareCard.vue'
import PlanCard from '../components/PlanCard.vue'
import { demo } from '../data/demo'
import { planToday } from '../plan/basePlan'

const plan = planToday(demo)
const checkIn = ref<CheckIn | null>(null)
const note = ref('')
const busy = ref(false)
// The result for the selected check-in: a saved one, or the one just generated
const current = ref<SavedResult | null>(loadResult(plan, null, null))
const all = ref(loadAll(plan, null))

// Show the saved answer for this check-in and note, if there is one
watch([checkIn, note], ([c, n]) => {
  current.value = loadResult(plan, c, n)
  all.value = loadAll(plan, n)
})

function onClear() {
  clearAll()
  current.value = null
  all.value = loadAll(plan, note.value)
}

function onResult(result: AdjustResult) {
  current.value = saveResult(plan, checkIn.value, note.value, result)
  all.value = loadAll(plan, note.value)
}
</script>

<template>
  <div>
    <h1 class="mb-4 text-2xl font-bold text-zinc-50">Today's run</h1>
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
