import type { DemoData } from './demo'

/**
 * Re-date imported data so that day 0 is today.
 *
 * Training data stores days relative to an anchor date (day 0 = the export day). The demo has no
 * anchor, so its last day always shows as today. An import made 3 days ago should instead show its
 * last day as 3 days ago, with no data for the days since. This shifts every `day` by the number of
 * days between the anchor and today. Pure function: no Vue, no storage (unit-tested in tests/).
 */

/** Whole days from date `a` to date `b` (local calendar days, DST-safe). */
export function daysBetween(a: Date, b: Date): number {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((ub - ua) / 86_400_000)
}

/** "2026-11-22" → local midnight of that date */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function rebaseToToday(data: DemoData, today = new Date()): DemoData {
  if (!data.anchorDate) return data
  const shift = daysBetween(parseLocalDate(data.anchorDate), today)
  if (shift === 0) return data
  const move = <T extends { day: number }>(rows: T[]) => rows.map((r) => ({ ...r, day: r.day - shift }))
  return {
    ...data,
    range: { fromDay: data.range.fromDay - shift, toDay: data.range.toDay - shift },
    activities: move(data.activities),
    daily: move(data.daily),
    sleep: move(data.sleep),
    hrv: move(data.hrv),
    vo2max: move(data.vo2max),
  }
}
