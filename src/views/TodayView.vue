<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AdjustContext, AdjustResult, CheckIn } from '../ai/adjust'
import { CHECK_IN_ORDER, clearAll, loadResult, saveResult, type SavedResult } from '../ai/resultCache'
import type { AiRoute } from '../ai/hybrid'
import AdjustCard from '../components/AdjustCard.vue'
import AfterAiCard from '../components/AfterAiCard.vue'
import CompareCard from '../components/CompareCard.vue'
import PlanCard from '../components/PlanCard.vue'
import WeatherLocationPicker from '../components/WeatherLocationPicker.vue'
import { activeData } from '../data/source'
import { DEMO_CITY, forecastFor, locationFromActivities, slotHour, type Weather, type WeatherLocation } from '../data/weather'
import { aiTone } from '../lib/tone'
import { planToday } from '../plan/basePlan'
import { planForSlot, runSlots, type RunSlot } from '../plan/timing'

// Read once; the page re-mounts when the data source changes
const basePlan = planToday(activeData.value)
const hour = new Date().getHours()
const slot = ref<RunSlot>(hour < 5 || hour >= 17 ? 'evening' : hour >= 12 ? 'midday' : 'morning')
const checkIn = ref<CheckIn | null>(null)
// The slot adjusts for time of day only; the check-in is handled once, by the AI step and safety rules
const plan = computed(() => planForSlot(basePlan, slot.value))
const note = ref('')
// Expected AI route while a request runs (null when idle)
const aiRoute = ref<AiRoute | null>(null)
const busy = computed(() => aiRoute.value !== null)
const activityLocation = locationFromActivities(activeData.value.activities)
const location = ref<WeatherLocation>(activityLocation ?? DEMO_CITY)
const locationSource = ref(activityLocation ? 'From your latest activity' : 'Demo default: no city in activity data')
try {
  const saved = JSON.parse(localStorage.getItem('pocketpacer.weatherLocation.v1') ?? 'null')
  if (saved && typeof saved.name === 'string' && saved.name.length <= 200 && Number.isFinite(saved.latitude) && Math.abs(saved.latitude) <= 90 && Number.isFinite(saved.longitude) && Math.abs(saved.longitude) <= 180) { location.value = saved; locationSource.value = 'Your selected city' }
} catch { /* default demo city */ }
function selectLocation(value: WeatherLocation) {
  location.value = value
  locationSource.value = 'Your selected city'
  try { localStorage.setItem('pocketpacer.weatherLocation.v1', JSON.stringify(value)) } catch { /* optional */ }
}

// Weather for the chosen slot's hour; 'loading' until the first answer
const runHour = computed(() => slotHour(slot.value, basePlan.stats.usualStartHour))
const weather = ref<Weather | null | 'loading'>('loading')
const weatherValue = computed(() => (weather.value === 'loading' ? null : weather.value))
watch(
  [runHour, location],
  async ([h, selectedLocation], _old, onCleanup) => {
    let active = true
    onCleanup(() => { active = false })
    weather.value = 'loading'
    const result = await forecastFor(h, selectedLocation)
    if (active) weather.value = result
  },
  { immediate: true },
)

const ctx = (c: CheckIn | null = checkIn.value): AdjustContext => ({
  checkIn: c,
  note: note.value,
  weather: weatherValue.value,
  tone: aiTone.value,
})

// The result for the selected check-in: a saved one, or the one just generated
const current = ref<SavedResult | null>(null)
const loadComparisons = () =>
  CHECK_IN_ORDER.map((c) => ({ checkIn: c, saved: loadResult(plan.value, ctx(c)) }))
const all = ref(loadComparisons())

function refreshSaved() {
  current.value = loadResult(plan.value, ctx())
  all.value = loadComparisons()
}

// Show the saved answer for this slot, check-in, note, forecast and tone, if there is one
watch([plan, checkIn, note, weatherValue, aiTone], refreshSaved, { immediate: true })

function onClear() {
  clearAll()
  refreshSaved()
}

function onResult(result: AdjustResult) {
  // Save under the tone the request was made with (the tone may have changed while waiting)
  const saved = saveResult(plan.value, { ...ctx(), tone: result.input.response_tone }, result)
  current.value = result.input.response_tone === aiTone.value ? saved : loadResult(plan.value, ctx())
  all.value = loadComparisons()
}
</script>

<template>
  <div>
    <h1 class="mb-4 text-2xl font-bold text-zinc-50">Today's run</h1>
    <WeatherLocationPicker :location="location" :source="locationSource" :disabled="busy" @select="selectLocation" />
    <fieldset :disabled="busy" class="mb-4">
      <legend class="mb-2 text-sm font-semibold text-zinc-200">When would you like to run?</legend>
      <div class="grid grid-cols-3 gap-2">
        <button v-for="s in runSlots" :key="s" type="button" :aria-pressed="slot === s" @click="slot = s" class="rounded-xl border px-2 py-3 text-sm capitalize disabled:opacity-50" :class="slot === s ? 'border-accent bg-accent/10 text-accent' : 'border-zinc-700 text-zinc-300'">{{ s }}</button>
      </div>
      <p class="mt-2 text-xs text-zinc-400">One workout for today. Midday and evening are shorter and easy; how you feel is taken into account by the AI below.</p>
    </fieldset>
    <div class="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
      <PlanCard :plan="plan" :weather="weather" :run-hour="runHour" />
      <div class="space-y-4">
        <AdjustCard
          v-model:check-in="checkIn"
          v-model:note="note"
          :plan="plan"
          :weather="weatherValue"
          :has-saved="!!current"
          @result="onResult"
          @busy="aiRoute = $event"
        />
        <AfterAiCard :plan="plan" :result="busy ? null : current?.result ?? null" :saved-at="current?.savedAt ?? null" :route="aiRoute" />
        <CompareCard :rows="all" :current="checkIn" @select="checkIn = $event" @clear="onClear" />
      </div>
    </div>
  </div>
</template>
