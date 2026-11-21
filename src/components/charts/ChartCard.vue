<script setup lang="ts">
import type { TableView } from './types'

/** Card around one chart: title, headline value, the chart, and a collapsible table view. */
defineProps<{ title: string; value?: string; sub?: string; table: TableView }>()
</script>

<template>
  <section class="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
    <div class="mb-3 flex items-baseline justify-between gap-3">
      <h2 class="text-sm font-medium text-zinc-300">{{ title }}</h2>
      <p v-if="value" class="text-right">
        <span class="text-lg font-semibold text-zinc-50">{{ value }}</span>
        <span v-if="sub" class="block text-xs text-zinc-500">{{ sub }}</span>
      </p>
    </div>
    <slot />
    <details class="mt-2 text-xs">
      <summary class="cursor-pointer select-none text-zinc-500 hover:text-zinc-300">Show table</summary>
      <div class="mt-2 max-h-64 overflow-y-auto">
        <table class="w-full tabular-nums">
          <thead class="sticky top-0 bg-zinc-900 text-left text-zinc-500">
            <tr>
              <th v-for="(c, i) in table.columns" :key="c" scope="col" class="py-1 font-medium" :class="i ? 'text-right' : ''">
                {{ c }}
              </th>
            </tr>
          </thead>
          <tbody class="text-zinc-300">
            <tr v-for="(row, r) in table.rows" :key="r" class="border-t border-zinc-800">
              <td v-for="(cell, i) in row" :key="i" class="py-1" :class="i ? 'text-right' : ''">{{ cell }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </section>
</template>
