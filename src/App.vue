<script setup lang="ts">
import OptionsMenu from './components/OptionsMenu.vue'
import { dataKey } from './data/source'
</script>
<template>
  <div class="mx-auto min-h-dvh max-w-md px-4 pb-10 pt-6 lg:max-w-6xl lg:px-8">
    <header class="mb-6 flex items-center gap-1 sm:gap-2">
      <RouterLink to="/" class="flex shrink-0 items-center gap-2 rounded-lg" aria-label="Pocket Pacer: go to Today">
        <img src="/favicon.svg?v=latvia-3" alt="" class="size-7" />
        <span class="whitespace-nowrap text-lg font-semibold tracking-tight text-zinc-50">Pocket Pacer</span>
      </RouterLink>
      <nav class="ml-auto flex gap-0.5 text-sm sm:gap-1" aria-label="Main">
        <RouterLink
          v-for="link in [{ to: '/', label: 'Today' }, { to: '/data', label: 'Data' }, { to: '/connect', label: 'Connect' }]"
          :key="link.to"
          :to="link.to"
          class="rounded-lg px-2 py-1.5 text-zinc-400 hover:text-zinc-100 sm:px-3"
          exact-active-class="bg-zinc-900 !text-accent"
        >
          {{ link.label }}
        </RouterLink>
      </nav>
      <OptionsMenu />
    </header>
    <main>
      <RouterView :key="dataKey" />
    </main>
  </div>
</template>
