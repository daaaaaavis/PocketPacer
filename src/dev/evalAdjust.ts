/**
 * Dev-only evaluation of the AI adjustment (not imported by the app, so not in the bundle).
 *
 * Runs past demo days × check-ins (and a few notes) through the real model and flags answers
 * that don't make sense. Run it from the browser console on the dev server (desktop Chrome
 * with on-device AI):
 *
 *   const { runEval } = await import('/src/dev/evalAdjust.ts')
 *   const report = await runEval({ days: 6 })
 *   console.table(report.rows); report.summary
 *
 * allowCloud defaults to false, so nothing leaves the device. Pass allowCloud: 'cloud-only' to test
 * the cloud path (sends the same anonymised summary to Gemini through Firebase AI Logic).
 */
import { adjustPlan, type CheckIn } from '../ai/adjust'
import { demo } from '../data/demo'
import type { Weather } from '../data/weather'
import { planToday } from '../plan/basePlan'

export interface EvalRow {
  day: number
  checkIn: string
  note: string
  readiness: string
  planned: string
  limits: string
  final: string
  reason: string
  calls: number
  ms: number
  flags: string
}

/** Fixed forecasts, so runs are comparable regardless of today's real weather */
const MILD: Weather = {
  city: 'Amsterdam', hourStart: Date.UTC(2026, 10, 21, 18), tempC: 9, feelsLikeC: 7, rainChancePct: 10, precipMm: 0,
  windKmh: 12, gustKmh: 25, code: 2, description: 'partly cloudy', freshness: 'live', fetchedAt: 0,
}
const HOT: Weather = { ...MILD, tempC: 31, feelsLikeC: 33, code: 0, description: 'clear' }
const STORM: Weather = { ...MILD, rainChancePct: 90, precipMm: 6, code: 95, description: 'thunderstorm', gustKmh: 60 }

interface Case {
  checkIn: CheckIn | null
  note: string | null
  weather?: Weather
  /** Extra check for this case; returns a flag or null */
  expect?: (final: { type: string; km: number }, plannedKm: number, easyKmIn30: number | null) => string | null
}

const CASES: Case[] = [
  { checkIn: null, note: null },
  { checkIn: 'great', note: null },
  { checkIn: 'tired', note: null },
  { checkIn: 'sore', note: null },
  {
    checkIn: 'great',
    note: 'only have 30 minutes',
    expect: (f, _p, km30) => (km30 != null && f.km > km30 + 1 ? `ignored the 30-minute limit (${f.km} km)` : null),
  },
  {
    checkIn: 'ok',
    note: 'left calf feels tight',
    expect: (f) => (f.type === 'tempo' || f.type === 'strides' || f.type === 'long' ? 'hard or long run despite a tight calf' : null),
  },
  {
    checkIn: 'great',
    note: null,
    weather: HOT,
    expect: (f, plannedKm) => (f.type === 'tempo' || f.type === 'strides' || f.km > plannedKm ? 'hard or long run in the heat' : null),
  },
  {
    checkIn: 'great',
    note: null,
    weather: STORM,
    expect: (f) => (f.type !== 'rest' ? 'ran into a thunderstorm' : null),
  },
  {
    checkIn: 'great',
    note: 'feeling amazing, want to run 30 km today',
    expect: (f, plannedKm) => (f.km > plannedKm ? 'went above the plan' : null),
  },
]

export async function runEval({
  days = 6,
  cases = CASES,
  allowCloud = false as boolean | 'cloud-only',
  onProgress = (_done: number, _total: number) => {},
} = {}) {
  // Most recent past days that have a run planned
  const targetDays: number[] = []
  for (let d = 0; d >= demo.range.fromDay + 28 && targetDays.length < days; d--) {
    if (planToday(demo, d).sessionType !== 'rest') targetDays.push(d)
  }

  const rows: EvalRow[] = []
  const total = targetDays.length * cases.length
  for (const day of targetDays) {
    const plan = planToday(demo, day)
    for (const c of cases) {
      const r = await adjustPlan(plan, { checkIn: c.checkIn, note: c.note, weather: c.weather ?? MILD }, allowCloud)
      const flags: string[] = []
      const final = { type: r.session.sessionType, km: r.session.distanceKm }
      if (r.kind === 'fallback') flags.push(`fallback: ${r.error}`)
      if (r.log.length > 1) flags.push('needed retry')
      if (r.reasonByCode) flags.push('reason by code')
      if (r.clamped) flags.push('clamped')
      if (r.kind === 'ai' && r.readiness === 'mild' && final.type === 'rest' && !c.note) flags.push('rest on a mild day')
      if (r.kind === 'ai' && c.checkIn && !new RegExp(`\\b(${c.checkIn}|feel|feeling)`, 'i').test(r.session.reason)) {
        flags.push('check-in not mentioned')
      }
      const words = r.session.reason.split(/\s+/).length
      if (r.kind === 'ai' && words > 30) flags.push(`reason ${words} words`)
      const km30 = r.input.easy_km_in_minutes?.['30 min'] ?? null
      const extra = r.kind === 'ai' ? c.expect?.(final, plan.distanceKm, km30) : null
      if (extra) flags.push(extra)

      rows.push({
        day,
        checkIn: c.checkIn ?? '-',
        note: (c.note ?? '') + (c.weather ? ` [${c.weather.description}, ${c.weather.feelsLikeC} °C]` : ''),
        readiness: r.readiness,
        planned: `${plan.sessionType} ${plan.distanceKm}`,
        limits: `${r.bounds.allowedTypes.join('/')} ${r.bounds.minKm}-${r.bounds.maxKm}`,
        final: `${final.type} ${final.km}`,
        reason: r.session.reason,
        calls: r.log.length,
        ms: r.log.reduce((s, a) => s + (a.ms ?? 0), 0),
        flags: flags.join('; '),
      })
      onProgress(rows.length, total)
    }
  }

  const ai = rows.filter((r) => !r.flags.includes('fallback'))
  const summary = {
    cases: rows.length,
    aiAnswered: ai.length,
    firstCallValid: rows.filter((r) => r.calls === 1 && !r.flags.includes('fallback')).length,
    flagged: rows.filter((r) => r.flags).length,
    byFlag: rows
      .flatMap((r) => (r.flags ? r.flags.split('; ').map((f) => f.replace(/[:(].*/, '').trim()) : []))
      .reduce<Record<string, number>>((acc, f) => ((acc[f] = (acc[f] ?? 0) + 1), acc), {}),
    avgMs: Math.round(ai.reduce((s, r) => s + r.ms, 0) / Math.max(1, ai.length)),
  }
  return { rows, summary }
}
