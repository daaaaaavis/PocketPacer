<script setup lang="ts">
import { computed, ref } from 'vue'
import { convertGarmin } from '../data/garminConvert'
import { GarminError, fetchGarmin, type FetchProgress } from '../data/garminFetch'
import { imported, removeImport, saveImport, setSource, sourceInfo } from '../data/source'

/**
 * "Connect your data": demo (default), Garmin via a personal API key (workaround), Strava (not
 * available). Provider names are plain text, no logos, with a not-affiliated note (hackathon rule).
 * Plan and reasoning: docs/integrations-plan.md.
 */

const apiKey = ref('')
const busy = ref(false)
const progress = ref<FetchProgress | null>(null)
const error = ref<string | null>(null)
const confirmingRemove = ref(false)

const summary = computed(() => {
  const i = imported.value
  if (!i) return null
  const d = i.data
  return {
    when: new Date(i.importedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    runs: d.activities.filter((a) => a.type === 'running').length,
    nights: d.sleep.length,
    hrv: d.hrv.length,
    weeks: Math.round((d.range.toDay - d.range.fromDay + 1) / 7),
    label: i.label,
  }
})

async function connectGarmin() {
  const key = apiKey.value.trim()
  if (!key) return
  busy.value = true
  error.value = null
  progress.value = { done: 0, total: 1, step: 'Connecting' }
  try {
    const raw = await fetchGarmin(key, { onProgress: (p) => (progress.value = p) })
    const data = convertGarmin(raw, { anchored: true })
    if (!data.activities.length && !data.daily.length) {
      throw new GarminError('Garmin returned no runs or daily data for the last 12 weeks.', 'unexpected')
    }
    apiKey.value = '' // the key is never kept
    if (!saveImport(data, 'Garmin')) {
      error.value = "Imported, but your browser didn't allow saving it, so it lasts until you close this tab."
    }
  } catch (e) {
    error.value = e instanceof GarminError ? e.message : `Import failed: ${e instanceof Error ? e.message : String(e)}`
  } finally {
    busy.value = false
    progress.value = null
  }
}

function remove() {
  confirmingRemove.value = false
  removeImport()
}
</script>

<template>
  <div class="space-y-5">
    <div>
      <h1 class="text-2xl font-bold text-zinc-50">Connect your data</h1>
      <p class="mt-1 max-w-2xl text-sm text-zinc-400">
        Pocket Pacer runs on demo data by default. To use your own, pick one of the options below. Imported data
        is anonymised in your browser and stored only here; only the usual short summary goes to the AI.
      </p>
      <p class="mt-2 text-sm">
        <span class="text-zinc-500">Now using: </span>
        <b class="font-medium text-accent">{{ sourceInfo.label }}</b>
      </p>
    </div>

    <div class="grid items-start gap-4 lg:grid-cols-3">
      <!-- Demo -->
      <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-semibold text-zinc-50">Demo data</h2>
          <span v-if="sourceInfo.kind === 'demo'" class="rounded-full bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent">In use</span>
        </div>
        <p class="mt-2 text-sm text-zinc-400">
          12 weeks of anonymised data from one runner's watch. No account needed; the latest day always shows as today.
        </p>
        <button
          v-if="sourceInfo.kind !== 'demo'"
          class="mt-4 w-full rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:border-zinc-500"
          @click="setSource('demo')"
        >
          Use demo data
        </button>
      </section>

      <!-- Garmin -->
      <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-semibold text-zinc-50">Garmin</h2>
          <span
            v-if="sourceInfo.kind === 'imported' && summary?.label === 'Garmin'"
            class="rounded-full bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent"
          >In use</span>
          <span v-else class="rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-medium text-amber-300">Workaround</span>
        </div>
        <p class="mt-1 text-xs text-zinc-500">
          Not affiliated with or endorsed by Garmin. Official integration not available yet.
        </p>
        <p class="mt-3 text-sm text-zinc-300">
          Paste your Garmin Connect <b class="font-medium">Personal API key</b>. Pocket Pacer exchanges it for a
          temporary token, reads the last 12 weeks (runs, daily stats, sleep, HRV, VO2 max, heart-rate zones),
          anonymises it here and forgets the key.
        </p>
        <a
          class="mt-3 inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:border-zinc-500"
          href="https://connect.garmin.com/app/settings/personalApiToken"
          target="_blank"
          rel="noopener noreferrer"
        >
          Create a key in Garmin Connect <span aria-hidden="true">↗</span>
        </a>
        <ol class="mt-2 list-decimal space-y-0.5 pl-4 text-xs text-zinc-500 marker:text-zinc-600">
          <li>Log in to Garmin Connect if asked, then select <b class="font-medium text-zinc-400">Create Key</b>.</li>
          <li>Accept the terms and choose how long the key is valid.</li>
          <li>Select <b class="font-medium text-zinc-400">Create</b> and copy the key: Garmin shows it only once.</li>
        </ol>
        <p class="mt-2 text-xs text-zinc-500">
          Details on Garmin's
          <a class="underline hover:text-zinc-300" href="https://developer.garmin.com/gc-developer-program/personal/personal-api" target="_blank" rel="noopener noreferrer">Personal API page</a>.
          For now this works when you run the app locally (<code>npm run dev</code>); the hosted site needs its relay first.
        </p>

        <form class="mt-4" @submit.prevent="connectGarmin">
          <label for="garmin-key" class="text-xs font-medium text-zinc-400">Personal API key</label>
          <input
            id="garmin-key"
            v-model="apiKey"
            type="password"
            autocomplete="off"
            spellcheck="false"
            :disabled="busy"
            placeholder="GCDC_…"
            class="mt-1 block w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-accent/60 focus:outline-none"
          />
          <button
            type="submit"
            class="mt-3 w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-zinc-950 active:opacity-80 disabled:opacity-50"
            :disabled="busy || !apiKey.trim()"
          >
            {{ busy ? 'Importing…' : summary ? 'Import again' : 'Connect and import' }}
          </button>
        </form>

        <div v-if="progress" class="mt-3" role="status">
          <div class="h-1.5 overflow-hidden rounded-full bg-zinc-800">
            <div class="h-full bg-accent transition-[width]" :style="{ width: `${(progress.done / progress.total) * 100}%` }" />
          </div>
          <p class="mt-1 text-xs text-zinc-500">{{ progress.step }} ({{ progress.done }}/{{ progress.total }})</p>
        </div>
        <p v-if="error" class="mt-3 text-sm text-rose-300" role="alert">{{ error }}</p>

        <div v-if="summary" class="mt-4 rounded-xl bg-zinc-950 p-3 text-sm">
          <p class="text-zinc-200">
            Imported {{ summary.when }}: {{ summary.runs }} runs, {{ summary.nights }} nights of sleep,
            {{ summary.hrv }} HRV readings over {{ summary.weeks }} weeks.
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button
              v-if="sourceInfo.kind !== 'imported'"
              class="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:border-zinc-500"
              @click="setSource('imported')"
            >
              Use my data
            </button>
            <template v-if="!confirmingRemove">
              <button class="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200" @click="confirmingRemove = true">
                Remove imported data
              </button>
            </template>
            <span v-else class="flex items-center gap-2 text-xs">
              <span class="text-zinc-400">Remove it from this browser?</span>
              <button class="rounded-lg bg-rose-500/15 px-2.5 py-1 font-medium text-rose-300 hover:bg-rose-500/25" @click="remove">Yes, remove</button>
              <button class="rounded-lg px-2 py-1 text-zinc-400 hover:text-zinc-200" @click="confirmingRemove = false">Cancel</button>
            </span>
          </div>
        </div>
      </section>

      <!-- Strava -->
      <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-semibold text-zinc-50">Strava</h2>
          <span class="rounded-full bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-400">Not available</span>
        </div>
        <p class="mt-1 text-xs text-zinc-500">
          Not affiliated with or endorsed by Strava. Official integration not available.
        </p>
        <p class="mt-3 text-sm text-zinc-300">
          Strava's API terms don't allow its data to be used with AI apps, even with your permission. Since Pocket
          Pacer's recommendations come from an AI model, it can't offer a Strava connection.
        </p>
      </section>
    </div>
  </div>
</template>
