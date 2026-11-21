<script setup lang="ts">
import { computed } from 'vue'

/** Thin horizontal bar split into proportional segments (HR zones, sleep stages). */
const props = defineProps<{ segments: { value: number; class: string; label: string }[] }>()

const total = computed(() => props.segments.reduce((sum, s) => sum + Math.max(0, s.value), 0))
const title = computed(() =>
  props.segments.map((s) => `${s.label}: ${Math.round((s.value / (total.value || 1)) * 100)}%`).join(', '),
)
</script>

<template>
  <div class="flex h-2 w-full gap-px overflow-hidden rounded-full bg-zinc-800" role="img" :aria-label="title" :title="title">
    <template v-for="s in segments" :key="s.label">
      <div v-if="s.value > 0" :class="s.class" :style="{ width: `${(s.value / total) * 100}%` }" />
    </template>
  </div>
</template>
