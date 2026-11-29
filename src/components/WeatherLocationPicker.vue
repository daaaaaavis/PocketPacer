<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { z } from 'zod'
import type { SavedLocation } from '../data/weather'
import { aiBusy, selectWeatherLocation, weatherLocation, weatherLocationSource } from '../data/weatherLocation'

/** City search as you type (debounced), Open-Meteo geocoding. Lives in the Options menu. */
const DEBOUNCE_MS = 400
const query = ref('')
const results = ref<SavedLocation[]>([])
const message = ref('')
const searching = ref(false)
const responseSchema = z.object({ results: z.array(z.object({
  name: z.string(), country: z.string().optional(), admin1: z.string().optional(),
  latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
})).optional() })

let timer: ReturnType<typeof setTimeout> | undefined
let inFlight: AbortController | null = null

async function search() {
  inFlight?.abort()
  const name = query.value.trim()
  message.value = ''
  if (name.length < 2) { results.value = []; searching.value = false; return }
  const controller = new AbortController()
  inFlight = controller
  searching.value = true
  let timedOut = false
  const timeout = setTimeout(() => { timedOut = true; controller.abort() }, 8000)
  try {
    const params = new URLSearchParams({ name, count: '8', language: 'en', format: 'json' })
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal: controller.signal })
    if (!response.ok) throw new Error('Search unavailable')
    const data = responseSchema.parse(await response.json())
    if (inFlight !== controller) return
    results.value = (data.results ?? []).map(item => ({
      name: [item.name, item.admin1, item.country].filter(Boolean).join(', '),
      latitude: item.latitude, longitude: item.longitude,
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
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => void search(), DEBOUNCE_MS)
})
onBeforeUnmount(() => { clearTimeout(timer); inFlight?.abort() })

function searchNow() {
  clearTimeout(timer)
  void search()
}

function choose(location: SavedLocation) {
  selectWeatherLocation(location)
  results.value = []; message.value = ''; query.value = ''
  clearTimeout(timer)
}
</script>

<template>
  <div>
    <h3 class="text-sm font-semibold text-zinc-100">Weather location</h3>
    <p class="mt-1 text-xs text-zinc-400">
      <span class="text-zinc-200">{{ weatherLocation.name }}</span> · {{ weatherLocationSource }}
    </p>
    <form class="mt-3" role="search" @submit.prevent="searchNow">
      <label class="block text-xs text-zinc-400" for="weather-city">Change city</label>
      <input
        id="weather-city"
        v-model="query"
        :disabled="aiBusy"
        autocomplete="off"
        class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-accent/60 focus:outline-none disabled:opacity-50"
        placeholder="Start typing, e.g. Rīga"
      />
    </form>
    <p v-if="aiBusy" class="mt-2 text-xs text-zinc-500">Wait for the AI answer to change the city.</p>
    <p v-else-if="searching" role="status" class="mt-2 text-xs text-zinc-400">Searching…</p>
    <p v-else-if="message" role="status" class="mt-2 text-xs text-amber-200">{{ message }}</p>
    <ul v-if="results.length" class="mt-2 max-h-56 space-y-0.5 overflow-y-auto" aria-label="Matching locations">
      <li v-for="(item, index) in results" :key="index">
        <button
          type="button"
          :disabled="aiBusy"
          class="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800 focus-visible:bg-zinc-800 focus-visible:outline-none disabled:opacity-50"
          @click="choose(item)"
        >
          {{ item.name }}
        </button>
      </li>
    </ul>
    <p class="mt-3 text-[11px] leading-snug text-zinc-500">
      Search text and the chosen city's coordinates go to Open-Meteo. The city is saved in this browser; the AI
      gets the weather, not the location.
    </p>
  </div>
</template>
