<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { NOTE_MAX_LENGTH, adjustPlan, type AdjustResult, type CheckIn } from '../ai/adjust'
import { allowCloud, cloudAllowed, revokeCloud } from '../ai/consent'
import { checkDeviceModel, downloadDeviceModel, type AiRoute, type DeviceStatus } from '../ai/hybrid'
import type { Weather } from '../data/weather'
import type { BasePlan } from '../plan/basePlan'
import { runSlots, type RunSlot } from '../plan/timing'
import { aiTone } from '../lib/tone'
import CloudConsentDialog from './CloudConsentDialog.vue'

/**
 * Today's inputs in one block: when to run, how you feel, an optional note, then "Adjust with AI".
 * The parent owns the slot, check-in and note (v-model) and the result: it shows saved results per
 * check-in and the After AI block.
 */
const props = defineProps<{ plan: BasePlan; weather: Weather | null; hasSaved: boolean }>()
const slot = defineModel<RunSlot>('slot', { required: true })
const checkIn = defineModel<CheckIn | null>('checkIn', { required: true })
const note = defineModel<string>('note', { required: true })
/** busy: where the request is expected to run, or null when idle */
const emit = defineEmits<{ result: [AdjustResult]; busy: [AiRoute | null] }>()

const CHECK_INS: { id: CheckIn; label: string }[] = [
  { id: 'great', label: 'Great' },
  { id: 'ok', label: 'OK' },
  { id: 'tired', label: 'Tired' },
  { id: 'sore', label: 'Sore' },
]

const status = ref<DeviceStatus | 'checking'>('checking')
const progress = ref<number | null>(null)
const busy = ref(false)
const consentReason = ref<string | null>(null)
const declined = ref(false)

const isRest = computed(() => props.plan.sessionType === 'rest')
const canDownload = computed(() => status.value === 'downloadable' || status.value === 'downloading')
const deviceText = computed(() => {
  switch (status.value) {
    case 'checking': return 'Checking on-device AI…'
    case 'available': return 'On-device AI ready: your data stays on this device.'
    case 'downloadable': return 'On-device AI is supported but not downloaded yet.'
    case 'downloading': return 'On-device AI is downloading…'
    case 'unavailable': return "This device can't run on-device AI."
    case 'unsupported': return 'No on-device AI in this browser (needs desktop Chrome).'
  }
})

onMounted(async () => {
  status.value = await checkDeviceModel()
})

async function download() {
  progress.value = 0
  try {
    await downloadDeviceModel((f) => (progress.value = f))
    status.value = await checkDeviceModel()
  } finally {
    progress.value = null
  }
}

function adjust() {
  declined.value = false
  if (status.value !== 'available' && !cloudAllowed.value) {
    consentReason.value = canDownload.value
      ? "On-device AI isn't downloaded yet. You can download it, or use cloud AI for now."
      : "On-device AI isn't available in this browser."
    return
  }
  void run()
}

async function run() {
  busy.value = true
  // PREFER_ON_DEVICE runs on-device whenever Chrome reports the model as available, otherwise in the
  // cloud; without consent it is on-device only. The badge on the answer shows the actual source.
  emit('busy', status.value === 'available' ? 'device' : 'cloud')
  try {
    emit('result', await adjustPlan(props.plan, { checkIn: checkIn.value, note: note.value, weather: props.weather, tone: aiTone.value }, cloudAllowed.value))
  } finally {
    busy.value = false
    emit('busy', null)
  }
}

function onAccept(remember: boolean) {
  consentReason.value = null
  allowCloud(remember)
  void run()
}

function onDecline() {
  consentReason.value = null
  declined.value = true
}
</script>

<template>
  <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
    <h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">When would you like to run?</h2>
    <div class="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="When would you like to run today?">
      <button
        v-for="s in runSlots"
        :key="s"
        type="button"
        role="radio"
        :aria-checked="slot === s"
        class="rounded-xl border px-2 py-2.5 text-sm font-medium capitalize transition-colors disabled:opacity-50"
        :class="slot === s ? 'border-accent bg-accent/10 text-accent' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'"
        :disabled="busy"
        @click="slot = s"
      >
        {{ s }}
      </button>
    </div>
    <p class="mt-2 text-xs text-zinc-500">One workout for today. Midday and evening are shorter and easy.</p>

    <h2 class="mt-5 text-sm font-semibold uppercase tracking-wide text-zinc-400">How do you feel?</h2>
    <div class="mt-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label="How do you feel today?">
      <button
        v-for="c in CHECK_INS"
        :key="c.id"
        role="radio"
        :aria-checked="checkIn === c.id"
        class="rounded-xl border px-2 py-2.5 text-sm font-medium transition-colors"
        :class="checkIn === c.id ? 'border-accent bg-accent/10 text-accent' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'"
        :disabled="busy"
        @click="checkIn = checkIn === c.id ? null : c.id"
      >
        {{ c.label }}
      </button>
    </div>

    <label class="mt-4 block">
      <span class="text-xs font-medium text-zinc-400">Anything else? <span class="font-normal text-zinc-500">(optional)</span></span>
      <textarea
        v-model="note"
        :maxlength="NOTE_MAX_LENGTH"
        rows="2"
        :disabled="busy"
        placeholder="e.g. left calf feels tight, only have 30 minutes"
        class="mt-1 block w-full resize-none rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-accent/60 focus:outline-none"
      />
      <span class="mt-1 block text-[11px] text-zinc-500">Shared with the AI along with your training summary. Don't include personal details.</span>
    </label>

    <p class="mt-4 text-xs text-zinc-500">{{ deviceText }}</p>
    <button
      v-if="canDownload"
      class="mt-2 rounded-xl border border-accent/60 px-4 py-2 text-sm font-medium text-accent active:bg-accent/10 disabled:opacity-50"
      :disabled="progress !== null"
      @click="download"
    >
      {{ progress === null ? 'Download on-device model' : `Downloading… ${Math.round(progress * 100)}%` }}
    </button>

    <button
      class="mt-3 w-full rounded-xl px-4 py-3 font-semibold active:opacity-80 disabled:opacity-50"
      :class="hasSaved ? 'border border-zinc-700 text-zinc-200 hover:border-zinc-500' : 'bg-accent text-zinc-950'"
      :disabled="busy || status === 'checking'"
      @click="adjust"
    >
      {{ busy ? 'Adjusting…' : hasSaved ? 'Regenerate' : isRest ? 'Ask AI about the rest day' : 'Adjust with AI' }}
    </button>

    <p v-if="declined" class="mt-4 text-sm text-zinc-400">
      No AI then: the planned session stands, with the safety rules applied.
    </p>
    <p v-if="cloudAllowed" class="mt-4 text-xs text-zinc-500">
      Cloud fallback allowed.
      <button class="underline" @click="revokeCloud">Turn off</button>
    </p>

    <CloudConsentDialog v-if="consentReason" :reason="consentReason" @accept="onAccept" @decline="onDecline" />
  </section>
</template>
