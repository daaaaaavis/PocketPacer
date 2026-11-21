import { dayToDate, type DemoData } from '../data/demo'

/** "21 Nov" for a relative demo day */
export function dayShort(day: number): string {
  return dayToDate(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export interface Week {
  start: number // relative day of the Monday
  end: number // relative day of the Sunday, or today for the current week
  partial: boolean
}

/** Calendar weeks (Monday to Sunday) fully inside [fromDay, toDay]; the current week may be partial. */
export function calendarWeeks(fromDay: number, toDay: number): Week[] {
  const mondayOf = (day: number) => day - ((dayToDate(day).getDay() + 6) % 7)
  let monday = mondayOf(fromDay)
  if (monday < fromDay) monday += 7
  const weeks: Week[] = []
  for (; monday <= toDay; monday += 7) {
    const end = Math.min(monday + 6, toDay)
    weeks.push({ start: monday, end, partial: end < monday + 6 })
  }
  return weeks
}

/** Every relative day from fromDay to toDay, inclusive. */
export function dayRange(fromDay: number, toDay: number): number[] {
  return Array.from({ length: toDay - fromDay + 1 }, (_, i) => fromDay + i)
}

/** Look up a value per day; missing days become null. */
export function byDay<T extends { day: number }>(rows: T[], days: number[], pick: (row: T) => number | null) {
  const map = new Map(rows.map((r) => [r.day, r]))
  return days.map((d) => {
    const row = map.get(d)
    return row ? pick(row) : null
  })
}

/** Trailing average over `window` points, null when fewer than `minPoints` values are present. */
export function rollingAverage(values: (number | null)[], window = 7, minPoints = 4): (number | null)[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1).filter((v): v is number => v != null)
    return slice.length >= minPoints ? slice.reduce((s, v) => s + v, 0) / slice.length : null
  })
}

export function median(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x != null).sort((a, b) => a - b)
  if (!v.length) return null
  const mid = Math.floor(v.length / 2)
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
}

/** Weekly totals of running distance and training load (all activities). */
export function weeklyTotals(data: DemoData) {
  return calendarWeeks(data.range.fromDay, data.range.toDay).map((w) => {
    const acts = data.activities.filter((a) => a.day >= w.start && a.day <= w.end)
    return {
      week: w,
      runKm: acts.filter((a) => a.type === 'running').reduce((s, a) => s + a.distanceKm, 0),
      runs: acts.filter((a) => a.type === 'running').length,
      load: acts.reduce((s, a) => s + (a.trainingLoad ?? 0), 0),
    }
  })
}
