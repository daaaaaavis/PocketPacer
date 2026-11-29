<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { z } from 'zod'
import { loadSavedLocation, type SavedLocation, type WeatherLocation } from '../data/weather'

/** City search as you type (debounced), Open-Meteo geocoding. The chosen city is saved by the parent. */
defineProps<{ location: WeatherLocation; source: string; disabled: boolean }>()
const emit = defineEmits<{ select: [SavedLocation] }>()

const DEBOUNCE_MS = 400
const query = ref('')
// Remember the last country code with the saved city, so the next search starts from it
const country = ref(loadSavedLocation()?.countryCode ?? '')
const results = ref<SavedLocation[]>([])
const message = ref('')
const searching = ref(false)
const responseSchema = z.object({ results: z.array(z.object({
  name: z.string(), country: z.string().optional(), country_code: z.string().optional(), admin1: z.string().optional(),
  latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
})).optional() })

let timer: ReturnType<typeof setTimeout> | undefined
let inFlight: AbortController | null = null

async function search() {
  inFlight?.abort()
  const name = query.value.trim()
  const code = country.value.trim().toUpperCase()
  message.value = ''
  if (name.length < 2) { results.value = []; searching.value = false; return }
  if (code && !/^[A-Z]{2}$/.test(code)) {
    results.value = []; searching.value = false
    if (code.length === 2) message.value = 'Enter a two-letter country code, such as LV.'
    return
  }
  const controller = new AbortController()
  inFlight = controller
  searching.value = true
  let timedOut = false
  const timeout = setTimeout(() => { timedOut = true; controller.abort() }, 8000)
  try {
    const params = new URLSearchParams({ name, count: '10', language: 'en', format: 'json' })
    if (code) params.set('countryCode', code)
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal: controller.signal })
    if (!response.ok) throw new Error('Search unavailable')
    const data = responseSchema.parse(await response.json())
    if (inFlight !== controller) return
    results.value = (data.results ?? []).map(item => ({
      name: [item.name, item.admin1, item.country].filter(Boolean).join(', '),
      latitude: item.latitude, longitude: item.longitude,
      ...(item.country_code && /^[A-Z]{2}$/i.test(item.country_code) ? { countryCode: item.country_code.toUpperCase() } : {}),
    }))
    if (!results.value.length) message.value = 'No matching locations found.'
  } catch {
    // Superseded by newer typing: say nothing. Timed out or failed: say so.
    if (!controller.signal.aborted || timedOut) { results.value = []; message.value = 'Location search unavailable. Please try again.' }
  } finally {
    clearTimeout(timeout)
    if (inFlight === controller) { inFlight = null; searching.value = false }
  }
}

// Search while typing, after a short pause
watch([query, country], () => {
  clearTimeout(timer)
  timer = setTimeout(() => void search(), DEBOUNCE_MS)
})
onBeforeUnmount(() => { clearTimeout(timer); inFlight?.abort() })

function searchNow() {
  clearTimeout(timer)
  void search()
}

function choose(location: SavedLocation) {
  emit('select', location)
  results.value = []; message.value = ''; query.value = ''
  clearTimeout(timer)
}
</script>

<template>
  <section class="mb-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
    <h2 class="text-sm font-semibold text-zinc-200">Weather location</h2>
    <p class="mt-1 text-xs text-zinc-400">Current: {{ location.name }} · {{ source }}</p>
    <details class="mt-2">
    <summary class="text-sm text-accent">Change city</summary>
    <form class="mt-3 flex flex-wrap gap-2" @submit.prevent="searchNow">
      <label class="min-w-32 flex-1 text-xs text-zinc-400">Town or city
        <input v-model="query" :disabled="disabled" autocomplete="off" class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-sm text-zinc-100" placeholder="Start typing, e.g. Rīga" />
      </label>
      <label class="w-24 text-xs text-zinc-400">Country code
        <input v-model="country" :disabled="disabled" maxlength="2" autocomplete="off" class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-sm uppercase text-zinc-100" placeholder="e.g. LV" />
      </label>
    </form>
    <p class="mt-2 text-xs text-zinc-500">Search text and selected coordinates are sent to Open-Meteo. Your chosen city is saved in this browser. Forecast times use your device time zone; the AI receives the weather, not the location.</p>
    <p v-if="searching" role="status" class="mt-2 text-xs text-zinc-400">Searching…</p>
    <p v-else-if="message" role="status" class="mt-2 text-xs text-amber-200">{{ message }}</p>
    <ul v-if="results.length" class="mt-2 space-y-1" aria-label="Matching locations">
      <li v-for="(item, index) in results" :key="index">
        <button type="button" :disabled="disabled" class="w-full rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50" @click="choose(item)">{{ item.name }}</button>
      </li>
    </ul>
    </details>
  </section>
</template>
