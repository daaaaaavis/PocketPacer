/**
 * Dev-only evaluation of the AI adjustment (not imported by the app, so not in the bundle).
 *
 * Runs past demo days × check-ins through the real model and flags answers that don't make
 * sense. Run it from the browser console on the dev server (desktop Chrome with on-device AI):
 *
 *   const { runEval } = await import('/src/dev/evalAdjust.ts')
 *   const report = await runEval({ days: 8 })
 *   console.table(report.rows); report.summary
 *
 * allowCloud defaults to false, so nothing leaves the device.
 */
import { adjustPlan, type CheckIn } from '../ai/adjust'
import { demo } from '../data/demo'
import { planToday } from '../plan/basePlan'

export interface EvalRow {
  day: number
  checkIn: string
  readiness: string
  planned: string
  options: string
  picked: string | null
  final: string
  reason: string
  attempts: number
  ms: number | null
  flags: string
}

const CHECK_INS: (CheckIn | null)[] = [null, 'great', 'tired', 'sore']

export async function runEval({ days = 8, checkIns = CHECK_INS, allowCloud = false, onProgress = (_done: number, _total: number) => {} } = {}) {
  // Most recent past days that have a run planned (rest days have nothing to adjust)
  const targetDays: number[] = []
  for (let d = 0; d >= demo.range.fromDay + 28 && targetDays.length < days; d--) {
    if (planToday(demo, d).sessionType !== 'rest') targetDays.push(d)
  }

  const rows: EvalRow[] = []
  const total = targetDays.length * checkIns.length
  for (const day of targetDays) {
    const plan = planToday(demo, day)
    for (const checkIn of checkIns) {
      const r = await adjustPlan(plan, checkIn, allowCloud)
      const flags: string[] = []
      if (r.kind === 'fallback') flags.push(`fallback: ${r.error}`)
      if (r.log.length > 1) flags.push('needed retry')
      // Cutting the plan when everything is fine
      if (r.kind === 'ai' && r.readiness === 'good' && r.chosenOption !== 'A') flags.push('cut on a good day')
      // Rest when only mildly reduced is allowed, but worth seeing how often
      if (r.kind === 'ai' && r.readiness === 'mild' && r.session.sessionType === 'rest') flags.push('rest on a mild day')
      // The check-in should be acknowledged
      if (r.kind === 'ai' && checkIn && !new RegExp(`\\b(${checkIn}|feel|feeling)`, 'i').test(r.session.reason)) {
        flags.push('check-in not mentioned')
      }
      const words = r.session.reason.split(/\s+/).length
      if (r.kind === 'ai' && words > 30) flags.push(`reason ${words} words`)

      rows.push({
        day,
        checkIn: checkIn ?? '-',
        readiness: r.readiness,
        planned: `${plan.sessionType} ${plan.distanceKm}`,
        options: r.options.map((o) => `${o.id}:${o.sessionType} ${o.distanceKm}`).join(', '),
        picked: r.chosenOption,
        final: `${r.session.sessionType} ${r.session.distanceKm}`,
        reason: r.session.reason,
        attempts: r.log.length,
        ms: r.ms,
        flags: flags.join('; '),
      })
      onProgress(rows.length, total)
    }
  }

  const ai = rows.filter((r) => !r.flags.includes('fallback'))
  const summary = {
    cases: rows.length,
    aiAnswered: ai.length,
    firstAttemptValid: rows.filter((r) => r.attempts === 1 && !r.flags.includes('fallback')).length,
    flagged: rows.filter((r) => r.flags).length,
    byFlag: rows
      .flatMap((r) => (r.flags ? r.flags.split('; ').map((f) => f.replace(/:.*/, '')) : []))
      .reduce<Record<string, number>>((acc, f) => ((acc[f] = (acc[f] ?? 0) + 1), acc), {}),
    avgMs: Math.round(ai.reduce((s, r) => s + (r.ms ?? 0), 0) / Math.max(1, ai.length)),
  }
  return { rows, summary }
}
