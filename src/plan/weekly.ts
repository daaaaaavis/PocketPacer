/**
 * Weekly volume: this week's target and safety cap from the last full calendar weeks.
 *
 * The baseline is the median of up to 4 full weeks, so one sick, travel or unusually big week
 * barely moves it. After a down week (last week under 70% of usual) this week is a comeback:
 * 75% of usual (or last week + 10% if that's more), never above usual. Otherwise the target is
 * the higher of usual and last week, and the cap is 10% above that.
 */

export interface WeeklyVolume {
  usualKm: number
  targetKm: number
  capKm: number
  /** Last week was well below usual (illness, travel, taper): building back up */
  comeback: boolean
}

export const DOWN_WEEK_SHARE = 0.7
export const COMEBACK_SHARE = 0.75
const MIN_CAP_KM = 10

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
}

/** fullWeeksKm: most recent full week first. */
export function weeklyVolume(fullWeeksKm: number[]): WeeklyVolume {
  if (!fullWeeksKm.length) return { usualKm: 0, targetKm: MIN_CAP_KM, capKm: MIN_CAP_KM, comeback: false }
  const lastKm = fullWeeksKm[0]
  const usualKm = median(fullWeeksKm)
  const comeback = usualKm > 0 && lastKm < DOWN_WEEK_SHARE * usualKm
  if (comeback) {
    const targetKm = Math.min(usualKm, Math.max(lastKm * 1.1, COMEBACK_SHARE * usualKm))
    // No +10% on top of usual while building back up
    return { usualKm, targetKm, capKm: Math.max(MIN_CAP_KM, usualKm), comeback }
  }
  const capKm = Math.max(MIN_CAP_KM, Math.max(lastKm, usualKm) * 1.1)
  const targetKm = Math.min(Math.max(usualKm, lastKm) || capKm, capKm)
  return { usualKm, targetKm, capKm, comeback }
}
