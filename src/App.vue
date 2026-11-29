<script setup lang="ts">
import { dataKey } from './data/source'
import { aiTone, tones } from './lib/tone'
</script>
<template>
  <div class="mx-auto min-h-dvh max-w-md px-4 pb-10 pt-6 lg:max-w-6xl lg:px-8">
    <header class="mb-6 flex items-center gap-2">
      <RouterLink to="/" class="flex items-center gap-2 rounded-lg" aria-label="Pocket Pacer: go to Today">
        <img src="/favicon.svg?v=latvia-2" alt="" class="size-7" />
        <span class="text-lg font-semibold tracking-tight text-zinc-50">Pocket Pacer</span>
      </RouterLink>
      <nav class="ml-auto flex gap-1 text-sm" aria-label="Main">
        <RouterLink
          v-for="link in [{ to: '/', label: 'Today' }, { to: '/data', label: 'Data' }, { to: '/connect', label: 'Connect' }]"
          :key="link.to"
          :to="link.to"
          class="rounded-lg px-3 py-1.5 text-zinc-400 hover:text-zinc-100"
          exact-active-class="bg-zinc-900 !text-accent"
        >
          {{ link.label }}
        </RouterLink>
      </nav>
      <details class="relative">
        <summary class="rounded-lg px-2 py-1.5 text-sm text-zinc-300">Options</summary>
        <div class="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-zinc-700 bg-zinc-900 p-4 shadow-xl">
          <label for="ai-tone" class="text-sm font-semibold">AI recommendation tone</label>
          <select id="ai-tone" v-model="aiTone" class="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-sm">
            <option v-for="tone in tones" :key="tone" :value="tone">{{ tone }}</option>
          </select>
          <p class="mt-2 text-xs text-zinc-400">Used for the next AI recommendation. AI wording can vary.</p>
        </div>
      </details>
    </header>
    <main>
      <RouterView :key="dataKey" />
    </main>
  </div>
</template>
