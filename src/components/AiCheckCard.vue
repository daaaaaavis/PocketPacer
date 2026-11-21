<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { checkDeviceModel, downloadDeviceModel, generate, type AiResult, type DeviceStatus } from '../ai/hybrid'
import { allowCloud, cloudAllowed, revokeCloud } from '../ai/consent'
import CloudConsentDialog from './CloudConsentDialog.vue'
import SourceBadge from './SourceBadge.vue'

const PROMPT = 'In one short sentence, give a runner an encouraging tip before an easy run.'

const status = ref<DeviceStatus | 'checking'>('checking')
const progress = ref<number | null>(null)
const busy = ref(false)
const result = ref<AiResult | null>(null)
const error = ref<string | null>(null)
const skipped = ref(false)
const consentReason = ref<string | null>(null)

const statusText = computed(() => {
  switch (status.value) {
    case 'checking': return 'Checking on-device AI…'
    case 'available': return 'On-device AI ready. Nothing leaves your device.'
    case 'downloadable': return 'On-device AI is supported but not downloaded yet.'
    case 'downloading': return 'On-device AI is downloading…'
    case 'unavailable': return "This device can't run on-device AI."
    case 'unsupported': return 'This browser has no on-device AI (needs desktop Chrome 139+).'
  }
})

const canDownload = computed(() => status.value === 'downloadable' || status.value === 'downloading')

onMounted(async () => {
  status.value = await checkDeviceModel()
})

async function download() {
  error.value = null
  progress.value = 0
  try {
    await downloadDeviceModel((fraction) => (progress.value = fraction))
    status.value = await checkDeviceModel()
  } catch (e) {
    error.value = `Download failed: ${message(e)}`
  } finally {
    progress.value = null
  }
}

async function run() {
  error.value = null
  skipped.value = false
  result.value = null

  if (status.value !== 'available' && !cloudAllowed.value) {
    consentReason.value = canDownload.value
      ? "On-device AI isn't downloaded yet. You can download it, or use cloud AI for now."
      : "On-device AI isn't available in this browser."
    return
  }
  await call()
}

async function call() {
  busy.value = true
  try {
    result.value = await generate(PROMPT, cloudAllowed.value)
  } catch (e) {
    if (!cloudAllowed.value) {
      // ONLY_ON_DEVICE failed: offer cloud instead of failing silently.
      consentReason.value = `On-device AI failed (${message(e)}).`
    } else {
      error.value = message(e)
    }
  } finally {
    busy.value = false
  }
}

function onAccept(remember: boolean) {
  consentReason.value = null
  allowCloud(remember)
  void call()
}

function onDecline() {
  consentReason.value = null
  skipped.value = true
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}
</script>

<template>
  <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
    <h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">AI check</h2>
    <p class="mt-2 text-sm text-zinc-300">{{ statusText }}</p>

    <div v-if="canDownload" class="mt-3">
      <button
        class="rounded-xl border border-accent/60 px-4 py-2 text-sm font-medium text-accent active:bg-accent/10 disabled:opacity-50"
        :disabled="progress !== null"
        @click="download"
      >
        {{ progress === null ? 'Download on-device model' : `Downloading… ${Math.round(progress * 100)}%` }}
      </button>
      <div v-if="progress !== null" class="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div class="h-full bg-accent transition-[width]" :style="{ width: `${progress * 100}%` }" />
      </div>
    </div>

    <button
      class="mt-4 w-full rounded-xl bg-accent px-4 py-3 font-semibold text-zinc-950 active:opacity-80 disabled:opacity-50"
      :disabled="busy || status === 'checking'"
      @click="run"
    >
      {{ busy ? 'Thinking…' : 'Run test prompt' }}
    </button>

    <div v-if="result" class="mt-4 rounded-xl bg-zinc-950 p-4">
      <p class="text-zinc-100">{{ result.text }}</p>
      <div class="mt-3 flex items-center gap-2 text-xs text-zinc-500">
        <SourceBadge :source="result.source" />
        <span>{{ result.ms }} ms</span>
      </div>
    </div>

    <p v-if="skipped" class="mt-4 text-sm text-zinc-400">Skipped AI. Today's plan would be shown as-is.</p>
    <p v-if="error" class="mt-4 text-sm text-red-400">{{ error }}</p>

    <p v-if="cloudAllowed" class="mt-4 text-xs text-zinc-500">
      Cloud fallback allowed.
      <button class="underline" @click="revokeCloud">Turn off</button>
    </p>

    <CloudConsentDialog v-if="consentReason" :reason="consentReason" @accept="onAccept" @decline="onDecline" />
  </section>
</template>
