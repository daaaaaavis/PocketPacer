<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { activeData, sourceInfo } from '../data/source'
import { hoursMinutes, num } from '../lib/format'
import { weeklyTotals } from '../lib/trends'
import ActivityList from '../components/data/ActivityList.vue'
import DailyList from '../components/data/DailyList.vue'
import RecoveryList from '../components/data/RecoveryList.vue'
import SleepList from '../components/data/SleepList.vue'
import TrendsPanel from '../components/data/TrendsPanel.vue'

// Read once; the page re-mounts when the data source changes (App.vue)
const data = activeData.value

const TABS = [
  { id: 'trends', label: 'Trends' },
  { id: 'activities', label: 'Activities' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'recovery', label: 'Recovery' },
  { id: 'daily', label: 'Daily' },
] as const
type TabId = (typeof TABS)[number]['id']

// Tab lives in the URL (?tab=sleep) so a view can be linked and survives reloads.
const route = useRoute()
const router = useRouter()
const tab = computed<TabId>(() => TABS.find((t) => t.id === route.query.tab)?.id ?? 'trends')
const setTab = (id: TabId) => router.replace({ query: { ...route.query, tab: id } })

const newestFirst = <T extends { day: number }>(rows: T[]) => [...rows].sort((a, b) => b.day - a.day)
const activities = computed(() =>
  [...data.activities].sort((a, b) => b.day - a.day || b.startHour - a.startHour),
)

const weeks = (data.range.toDay - data.range.fromDay + 1) / 7
const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null)
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null
}

const stats = computed(() => {
  const runs = data.activities.filter((a) => a.type === 'running')
  const totalKm = runs.reduce((s, a) => s + a.distanceKm, 0)
  // Same definition as the Trends chart: average over full calendar weeks only
  const full = weeklyTotals(data).filter((w) => !w.week.partial)
  const weeklyKm = full.reduce((s, w) => s + w.runKm, 0) / Math.max(1, full.length)
  return [
    { label: 'Runs', value: String(runs.length), sub: `${num(totalKm)} km total` },
    { label: 'Weekly distance', value: `${num(weeklyKm, 1)} km`, sub: 'average per full week' },
    { label: 'Sleep', value: hoursMinutes(avg(data.sleep.map((s) => s.totalMin))), sub: 'average per night' },
    { label: 'VO2 max', value: num(data.vo2max.at(-1)?.value ?? null, 1), sub: 'latest' },
  ]
})
</script>

<template>
  <div class="space-y-5">
    <div>
      <h1 class="text-2xl font-bold text-zinc-50">Your data</h1>
      <p v-if="sourceInfo.kind === 'demo'" class="mt-1 text-sm text-zinc-400">
        Demo data: the last {{ Math.round(weeks) }} weeks from one runner's watch, anonymised.
      </p>
      <p v-else class="mt-1 text-sm text-zinc-400">
        {{ sourceInfo.label }}: the last {{ Math.round(weeks) }} weeks, stored in this browser only.
        <span v-if="sourceInfo.ageDays > 0">Imported {{ sourceInfo.ageDays }} day{{ sourceInfo.ageDays === 1 ? '' : 's' }} ago, so the most recent days are missing.</span>
      </p>
    </div>

    <dl class="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
      <div v-for="s in stats" :key="s.label" class="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
        <dt class="text-xs text-zinc-500">{{ s.label }}</dt>
        <dd class="mt-1 text-xl font-semibold tabular-nums text-zinc-50">{{ s.value }}</dd>
        <dd class="text-xs text-zinc-500">{{ s.sub }}</dd>
      </div>
    </dl>

    <div role="tablist" aria-label="Data type" class="grid grid-cols-5 gap-1 rounded-xl bg-zinc-900 p-1 lg:max-w-2xl">
      <button
        v-for="t in TABS"
        :id="`tab-${t.id}`"
        :key="t.id"
        role="tab"
        :aria-selected="tab === t.id"
        :aria-controls="`panel-${t.id}`"
        class="min-w-0 truncate rounded-lg px-0.5 py-2 text-[13px] font-medium transition-colors"
        :class="tab === t.id ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'"
        @click="setTab(t.id)"
      >
        {{ t.label }}
      </button>
    </div>

    <section :id="`panel-${tab}`" role="tabpanel" :aria-labelledby="`tab-${tab}`">
      <TrendsPanel v-if="tab === 'trends'" />
      <ActivityList v-else-if="tab === 'activities'" :activities="activities" />
      <SleepList v-else-if="tab === 'sleep'" :nights="newestFirst(data.sleep)" />
      <RecoveryList v-else-if="tab === 'recovery'" class="lg:max-w-3xl" :hrv="newestFirst(data.hrv)" :daily="data.daily" />
      <DailyList v-else class="lg:max-w-3xl" :days="newestFirst(data.daily)" />
    </section>
  </div>
</template>
