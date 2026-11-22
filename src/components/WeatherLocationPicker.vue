<script setup lang="ts">
import { ref } from 'vue'
import { z } from 'zod'
import type { WeatherLocation } from '../data/weather'

defineProps<{ location: WeatherLocation; source: string; disabled: boolean }>()
const emit = defineEmits<{ select: [WeatherLocation] }>()
const query = ref('')
const country = ref('')
const results = ref<WeatherLocation[]>([])
const message = ref('')
const searching = ref(false)
const responseSchema = z.object({ results: z.array(z.object({
  name: z.string(), country: z.string().optional(), admin1: z.string().optional(),
  latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
})).optional() })
async function search() {
  if (query.value.trim().length < 2) { message.value = 'Enter at least two letters.'; return }
  if (country.value.trim() && !/^[a-zA-Z]{2}$/.test(country.value.trim())) {
    message.value = 'Enter a two-letter country code, such as LV.'; return
  }
  searching.value = true; message.value = ''; results.value = []
  try {
    const params = new URLSearchParams({ name: query.value.trim(), count: '10', language: 'en', format: 'json' })
    if (country.value.trim()) params.set('countryCode', country.value.trim().toUpperCase())
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error('Search unavailable')
    const data = responseSchema.parse(await response.json())
    results.value = (data.results ?? []).map(item => ({
      name: [item.name, item.admin1, item.country].filter(Boolean).join(', '),
      latitude: item.latitude, longitude: item.longitude,
    }))
    if (!results.value.length) message.value = 'No matching locations found.'
  } catch { message.value = 'Location search unavailable. Please try again.' }
  finally { searching.value = false }
}
function choose(location: WeatherLocation) {
  emit('select', location)
  results.value = []; message.value = ''
}
</script>

<template>
  <section class="mb-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
    <h2 class="text-sm font-semibold text-zinc-200">Weather location</h2>
    <p class="mt-1 text-xs text-zinc-400">Current: {{ location.name }} · {{ source }}</p>
    <details class="mt-2">
    <summary class="text-sm text-accent">Change city</summary>
    <form class="mt-3 flex flex-wrap gap-2" @submit.prevent="search">
      <label class="min-w-32 flex-1 text-xs text-zinc-400">Town or city
        <input v-model="query" :disabled="disabled || searching" class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-sm text-zinc-100" placeholder="e.g. Rīga" />
      </label>
      <label class="w-24 text-xs text-zinc-400">Country code
        <input v-model="country" :disabled="disabled || searching" maxlength="2" class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-sm uppercase text-zinc-100" placeholder="e.g. LV" />
      </label>
      <button :disabled="disabled || searching" class="self-end rounded-lg border border-zinc-600 px-3 py-2 text-sm text-zinc-100 disabled:opacity-50">{{ searching ? 'Searching…' : 'Search' }}</button>
    </form>
    <p class="mt-2 text-xs text-zinc-500">Search text and selected coordinates are sent to Open-Meteo. Forecast times use your device time zone; the AI receives the weather, not the location.</p>
    <p v-if="message" role="status" class="mt-2 text-xs text-amber-200">{{ message }}</p>
    <ul v-if="results.length" class="mt-2 space-y-1" aria-label="Matching locations">
      <li v-for="(item, index) in results" :key="index">
        <button :disabled="disabled" class="w-full rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50" @click="choose(item)">{{ item.name }}</button>
      </li>
    </ul>
    </details>
  </section>
</template>
