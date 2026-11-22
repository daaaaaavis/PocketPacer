<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ reason: string }>()
const emit = defineEmits<{ accept: [remember: boolean]; decline: [] }>()

const remember = ref(false)
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="consent-title">
    <div class="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-xl">
      <h2 id="consent-title" class="text-lg font-semibold text-zinc-50">Use cloud AI?</h2>
      <p class="mt-2 text-sm text-zinc-300">{{ reason }}</p>
      <p class="mt-2 text-sm text-zinc-400">
        A short summary is sent (distances, paces, sleep hours, weather, how you feel and any note). No location name, coordinates or account data.
      </p>

      <label class="mt-4 flex items-center gap-2 text-sm text-zinc-300">
        <input v-model="remember" type="checkbox" class="size-4 accent-accent" />
        Remember my choice
      </label>

      <div class="mt-5 flex flex-col gap-2">
        <button class="rounded-xl bg-accent px-4 py-3 font-semibold text-zinc-950 active:opacity-80" @click="emit('accept', remember)">
          Use cloud
        </button>
        <button class="rounded-xl border border-zinc-700 px-4 py-3 font-medium text-zinc-200 active:bg-zinc-800" @click="emit('decline')">
          Use plan without AI
        </button>
      </div>
    </div>
  </div>
</template>
