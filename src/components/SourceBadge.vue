<script setup lang="ts">
import { computed } from 'vue'
import { InferenceSource, type AiResult } from '../ai/hybrid'

const props = defineProps<{ source: AiResult['source'] }>()

const label = computed(() => {
  if (props.source === InferenceSource.ON_DEVICE) return 'On-device'
  if (props.source === InferenceSource.IN_CLOUD) return 'Cloud'
  return 'Unknown source'
})
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
    :class="source === InferenceSource.ON_DEVICE ? 'bg-accent/15 text-accent' : 'bg-sky-400/15 text-sky-300'"
  >
    <span class="size-1.5 rounded-full bg-current" aria-hidden="true" />
    {{ label }}
  </span>
</template>
