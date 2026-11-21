<script setup lang="ts">
import { ref, watch } from 'vue'
import type { AdjustResult, CheckIn } from '../ai/adjust'
import { loadAll, loadResult, saveResult, type SavedResult } from '../ai/resultCache'
import AdjustCard from '../components/AdjustCard.vue'
import AfterAiCard from '../components/AfterAiCard.vue'
import CompareCard from '../components/CompareCard.vue'
import PlanCard from '../components/PlanCard.vue'
import { demo } from '../data/demo'
import { planToday } from '../plan/basePlan'

const plan = planToday(demo)
const checkIn = ref<CheckIn | null>(null)
const busy = ref(false)
// The result for the selected check-in: a saved one, or the one just generated
const current = ref<SavedResult | null>(loadResult(plan, null))
const all = ref(loadAll(plan))

watch(checkIn, (c) => {
  current.value = loadResult(plan, c)
})

function onResult(result: AdjustResult) {
  current.value = saveResult(plan, checkIn.value, result)
  all.value = loadAll(plan)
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
          :plan="plan"
          :has-saved="!!current"
          @result="onResult"
          @busy="busy = $event"
        />
        <AfterAiCard :plan="plan" :result="busy ? null : current?.result ?? null" :saved-at="current?.savedAt ?? null" :busy="busy" />
        <CompareCard :rows="all" :current="checkIn" @select="checkIn = $event" />
      </div>
    </div>
  </div>
</template>
