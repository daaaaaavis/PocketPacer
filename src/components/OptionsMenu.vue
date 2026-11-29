<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { aiTone, toneLabels, tones } from '../lib/tone'
import WeatherLocationPicker from './WeatherLocationPicker.vue'

/** Header "Options" menu: AI tone and weather location. Closes on outside click, Escape or navigation. */
const open = ref(false)
const root = ref<HTMLElement | null>(null)
const button = ref<HTMLButtonElement | null>(null)

function onPointerDown(e: PointerEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false
}
function onKeyDown(e: KeyboardEvent) {
  if (open.value && e.key === 'Escape') {
    open.value = false
    button.value?.focus()
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeyDown)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeyDown)
})
const route = useRoute()
watch(() => route.fullPath, () => { open.value = false })
</script>

<template>
  <div ref="root" class="relative">
    <button
      ref="button"
      type="button"
      class="flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-zinc-400 hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent/60"
      :class="open ? 'bg-zinc-900 !text-zinc-100' : ''"
      aria-haspopup="dialog"
      :aria-expanded="open"
      aria-controls="options-panel"
      @click="open = !open"
    >
      <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
      <span class="sr-only sm:not-sr-only">Options</span>
      <svg class="hidden size-3.5 transition-transform sm:block" :class="open ? 'rotate-180' : ''" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z" clip-rule="evenodd" />
      </svg>
    </button>

    <div
      v-show="open"
      id="options-panel"
      role="dialog"
      aria-label="Options"
      class="absolute right-0 top-full z-30 mt-2 max-h-[80dvh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl shadow-black/50"
    >
      <section class="p-4">
        <label for="ai-tone" class="text-sm font-semibold text-zinc-100">AI recommendation tone</label>
        <div class="relative mt-2">
          <!-- Native arrow hidden (it sits flush right); our own chevron is padded and centred -->
          <select
            id="ai-tone"
            v-model="aiTone"
            class="block w-full cursor-pointer appearance-none rounded-lg border border-zinc-700 bg-zinc-950 py-2 pl-3 pr-9 text-sm text-zinc-100 focus:border-accent/60 focus:outline-none"
          >
            <option v-for="tone in tones" :key="tone" :value="tone">{{ toneLabels[tone] }}</option>
          </select>
          <svg class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z" clip-rule="evenodd" />
          </svg>
        </div>
        <p class="mt-2 text-xs text-zinc-500">Used for the next AI recommendation. AI wording can vary.</p>
      </section>
      <section class="border-t border-zinc-800 p-4">
        <WeatherLocationPicker />
      </section>
    </div>
  </div>
</template>
