<template>
  <div class="mx-auto min-h-dvh max-w-md px-4 pb-10 pt-6 lg:max-w-6xl lg:px-8">
    <header class="mb-6 flex items-center gap-2">
      <img src="/favicon.svg?v=latvia-2" alt="" class="size-7" />
      <span class="text-lg font-semibold tracking-tight text-zinc-50">Pocket Pacer</span>
      <nav class="ml-auto flex gap-1 text-sm" aria-label="Main">
        <RouterLink
          v-for="link in [{ to: '/', label: 'Today' }, { to: '/data', label: 'Data' }]"
          :key="link.to"
          :to="link.to"
          class="rounded-lg px-3 py-1.5 text-zinc-400 hover:text-zinc-100"
          exact-active-class="bg-zinc-900 !text-accent"
        >
          {{ link.label }}
        </RouterLink>
      </nav>
    </header>
    <main>
      <RouterView />
    </main>
  </div>
</template>
