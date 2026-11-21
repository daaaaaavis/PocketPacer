<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CHART_COLORS, type ChartBand, type ChartReference, type ChartSeries } from './types'

/**
 * Small SVG chart over an evenly spaced x-axis (days or weeks): bars and/or lines, an optional
 * shaded band and reference line, one y-axis. Crosshair tooltip on pointer and keyboard
 * (arrow keys); every value is also in the card's table view.
 */
const props = withDefaults(
  defineProps<{
    /** Tooltip header per x position */
    labels: string[]
    /** Axis label per x position ('' = no label) */
    axisLabels: string[]
    series: ChartSeries[]
    band?: ChartBand
    reference?: ChartReference
    format: (v: number) => string
    tickFormat?: (v: number) => string
    /** Fix the bottom of the y-axis (0 for bars); otherwise fitted to the data */
    yMin?: number
    height?: number
    description: string
  }>(),
  { height: 140, tickFormat: (v: number) => String(v) },
)

const root = ref<HTMLDivElement>()
const width = ref(340)
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([entry]) => (width.value = Math.round(entry.contentRect.width)))
  observer.observe(root.value!)
})
onBeforeUnmount(() => observer?.disconnect())

const M = { top: 20, right: 6, bottom: 22, left: 30 }
const n = computed(() => props.labels.length)
const plotW = computed(() => Math.max(60, width.value - M.left - M.right))
const step = computed(() => plotW.value / Math.max(1, n.value))
const xc = (i: number) => M.left + step.value * (i + 0.5)

function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw))
  const f = raw / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p
}

const domain = computed(() => {
  const vals = [
    ...props.series.flatMap((s) => s.values),
    ...(props.band ? [...props.band.low, ...props.band.high] : []),
    props.reference?.value ?? null,
  ].filter((v): v is number => v != null)
  let lo = props.yMin ?? Math.min(...vals)
  let hi = Math.max(...vals)
  if (props.yMin == null) {
    const pad = (hi - lo) * 0.1 || 1
    lo -= pad
    hi += pad
  }
  const s = niceStep((hi - lo || 1) / 3)
  lo = props.yMin ?? Math.floor(lo / s) * s
  hi = Math.ceil(hi / s) * s
  const ticks: number[] = []
  for (let t = lo; t <= hi + s / 2; t += s) ticks.push(Math.round(t * 1e6) / 1e6)
  return { lo, hi, ticks }
})
const y = (v: number) => M.top + props.height - ((v - domain.value.lo) / (domain.value.hi - domain.value.lo || 1)) * props.height
const baseY = computed(() => y(Math.max(domain.value.lo, 0)))

// --- Marks --------------------------------------------------------------------
const barW = computed(() => Math.max(1, Math.min(24, step.value - 2, step.value * 0.7)))

function barPath(i: number, v: number) {
  const w = barW.value
  const x0 = xc(i) - w / 2
  const yb = baseY.value
  const yt = y(v)
  const h = yb - yt
  if (h <= 0.5) return ''
  const r = Math.min(4, w / 2, h) // rounded data end, square at the baseline
  return `M${x0},${yb}V${yt + r}Q${x0},${yt} ${x0 + r},${yt}H${x0 + w - r}Q${x0 + w},${yt} ${x0 + w},${yt + r}V${yb}Z`
}

function linePath(s: ChartSeries) {
  let d = ''
  let pen = false
  s.values.forEach((v, i) => {
    if (v == null) {
      if (!s.connectNulls) pen = false
      return
    }
    d += `${pen ? 'L' : 'M'}${xc(i).toFixed(1)},${y(v).toFixed(1)}`
    pen = true
  })
  return d
}

/** Band polygons, one per run of consecutive days with both bounds */
const bandPaths = computed(() => {
  const b = props.band
  if (!b) return []
  const paths: string[] = []
  let run: number[] = []
  const flush = () => {
    if (run.length > 1) {
      const top = run.map((i) => `${xc(i).toFixed(1)},${y(b.high[i]!).toFixed(1)}`)
      const bottom = [...run].reverse().map((i) => `${xc(i).toFixed(1)},${y(b.low[i]!).toFixed(1)}`)
      paths.push(`M${top.join('L')}L${bottom.join('L')}Z`)
    }
    run = []
  }
  b.low.forEach((lo, i) => (lo != null && b.high[i] != null ? run.push(i) : flush()))
  flush()
  return paths
})

/** Axis labels that fit: walk from the newest backwards, keeping ~56px between labels
 *  (the edge label is end-anchored, so it extends further left than a centred one). */
const visibleAxis = computed(() => {
  const keep = new Set<number>()
  let lastX = Infinity
  for (let i = props.axisLabels.length - 1; i >= 0; i--) {
    if (!props.axisLabels[i]) continue
    if (lastX - xc(i) >= 56) {
      keep.add(i)
      lastX = xc(i)
    }
  }
  return keep
})

function axisAnchor(i: number) {
  const x = xc(i)
  if (x < M.left + 20) return 'start'
  if (x > width.value - M.right - 20) return 'end'
  return 'middle'
}

// --- Hover / focus --------------------------------------------------------------
const active = ref<number | null>(null)

function onPointer(e: PointerEvent) {
  const rect = (e.currentTarget as SVGElement).getBoundingClientRect()
  const i = Math.floor((e.clientX - rect.left - M.left) / step.value)
  active.value = Math.min(n.value - 1, Math.max(0, i))
}

function onKey(e: KeyboardEvent) {
  const cur = active.value ?? n.value - 1
  const next = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: n.value - 1 }[e.key]
  if (next == null) return
  e.preventDefault()
  active.value = Math.min(n.value - 1, Math.max(0, next))
}

const tooltip = computed(() => {
  const i = active.value
  if (i == null) return null
  const rows = props.series
    .map((s) => ({ name: s.name, color: s.color, kind: s.kind, value: s.values[i] }))
    .filter((r) => r.value != null)
    .map((r) => ({ ...r, text: props.format(r.value!) }))
  const b = props.band
  const bandText = b && b.low[i] != null && b.high[i] != null ? `${props.tickFormat(b.low[i]!)}–${props.tickFormat(b.high[i]!)}` : null
  const w = 150
  return {
    title: props.labels[i],
    rows,
    band: bandText ? { name: b!.name, text: bandText } : null,
    left: Math.min(Math.max(0, xc(i) - w / 2), width.value - w),
    width: w,
  }
})
</script>

<template>
  <div ref="root" class="relative">
    <ul
      v-if="series.length > 1 || band || reference"
      class="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400"
    >
      <li v-for="s in series" :key="s.name" class="flex items-center gap-1.5">
        <span
          v-if="s.kind === 'bar'"
          class="h-2.5 w-2 rounded-sm"
          :style="{ background: s.color }"
          aria-hidden="true"
        />
        <span v-else class="h-0.5 w-3 rounded-full" :style="{ background: s.color }" aria-hidden="true" />
        {{ s.name }}
      </li>
      <li v-if="band" class="flex items-center gap-1.5">
        <span class="h-2.5 w-3 rounded-sm" :style="{ background: band.color, opacity: 0.18 }" aria-hidden="true" />
        {{ band.name }}
      </li>
      <li v-if="reference" class="flex items-center gap-1.5">
        <span class="h-px w-3" :style="{ background: CHART_COLORS.reference }" aria-hidden="true" />
        {{ reference.name }}
      </li>
    </ul>

    <svg
      :width="width"
      :height="M.top + height + M.bottom"
      role="img"
      :aria-label="description"
      tabindex="0"
      class="block touch-pan-y rounded outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      @pointermove="onPointer"
      @pointerdown="onPointer"
      @pointerleave="active = null"
      @focus="active = n - 1"
      @blur="active = null"
      @keydown="onKey"
    >
      <!-- grid + y ticks -->
      <g class="tabular-nums">
        <template v-for="t in domain.ticks" :key="t">
          <line :x1="M.left" :x2="width - M.right" :y1="y(t)" :y2="y(t)" stroke="#27272a" stroke-width="1" />
          <text :x="M.left - 6" :y="y(t)" dy="0.32em" text-anchor="end" class="fill-zinc-500 text-[10px]">
            {{ tickFormat(t) }}
          </text>
        </template>
      </g>

      <!-- band -->
      <path v-for="(d, k) in bandPaths" :key="k" :d="d" :fill="band!.color" fill-opacity="0.14" />

      <!-- reference line -->
      <g v-if="reference">
        <line
          :x1="M.left"
          :x2="width - M.right"
          :y1="y(reference.value)"
          :y2="y(reference.value)"
          :stroke="CHART_COLORS.reference"
          stroke-width="1"
        />
      </g>

      <!-- crosshair -->
      <line
        v-if="active != null"
        :x1="xc(active)"
        :x2="xc(active)"
        :y1="M.top"
        :y2="M.top + height"
        stroke="#52525b"
        stroke-width="1"
      />

      <!-- series -->
      <template v-for="s in series" :key="s.name">
        <g v-if="s.kind === 'bar'">
          <template v-for="(v, i) in s.values" :key="i">
            <path
              v-if="v != null"
              :d="barPath(i, v)"
              :fill="s.color"
              :fill-opacity="active == null || active === i ? 1 : 0.55"
            />
          </template>
        </g>
        <g v-else>
          <path
            :d="linePath(s)"
            fill="none"
            :stroke="s.color"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
          <template v-if="s.dots">
            <template v-for="(v, i) in s.values" :key="i">
              <circle v-if="v != null" :cx="xc(i)" :cy="y(v)" r="4" :fill="s.color" stroke="#18181b" stroke-width="2" />
            </template>
          </template>
        </g>
      </template>

      <!-- active point marker on lines -->
      <template v-if="active != null">
        <template v-for="s in series" :key="s.name">
          <circle
            v-if="s.kind === 'line' && s.values[active] != null"
            :cx="xc(active)"
            :cy="y(s.values[active]!)"
            r="4.5"
            :fill="s.color"
            stroke="#18181b"
            stroke-width="2"
          />
        </template>
      </template>

      <!-- x axis -->
      <line :x1="M.left" :x2="width - M.right" :y1="baseY" :y2="baseY" stroke="#3f3f46" stroke-width="1" />
      <template v-for="(label, i) in axisLabels" :key="i">
        <text
          v-if="label && visibleAxis.has(i)"
          :x="xc(i)"
          :y="M.top + height + 15"
          :text-anchor="axisAnchor(i)"
          class="fill-zinc-500 text-[10px]"
        >
          {{ label }}
        </text>
      </template>
    </svg>

    <div
      v-if="tooltip"
      class="pointer-events-none absolute top-0 z-10 rounded-lg border border-zinc-700 bg-zinc-950/95 px-3 py-2 text-xs shadow-lg"
      :style="{ left: `${tooltip.left}px`, width: `${tooltip.width}px` }"
      aria-live="polite"
    >
      <p class="text-zinc-400">{{ tooltip.title }}</p>
      <p v-for="r in tooltip.rows" :key="r.name" class="mt-1 flex items-center gap-1.5">
        <span class="h-0.5 w-2.5 shrink-0 rounded-full" :style="{ background: r.color }" aria-hidden="true" />
        <b class="font-semibold tabular-nums text-zinc-50">{{ r.text }}</b>
        <span class="truncate text-zinc-400">{{ r.name }}</span>
      </p>
      <p v-if="tooltip.band" class="mt-1 text-zinc-400">{{ tooltip.band.name }} {{ tooltip.band.text }}</p>
      <p v-if="reference" class="mt-1 text-zinc-400">{{ reference.name }} {{ format(reference.value) }}</p>
    </div>
  </div>
</template>
