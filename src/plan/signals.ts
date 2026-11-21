import type { BasePlan } from './basePlan'

/**
 * Recovery facts as short statements with the verdict already included, so a small model
 * never has to compare numbers itself. Missing data is simply left out.
 * Thresholds: HRV below the personal baseline; sleep more than 1 h under need; resting HR
 * 3+ bpm above the 28-day average; Body Battery peak under 50.
 */
export function recoverySignals(plan: BasePlan): { concerns: string[]; normal: string[] } {
  const s = plan.stats
  const r1 = (n: number) => Math.round(n * 10) / 10
  const concerns: string[] = []
  const normal: string[] = []

  if (s.hrvLastNight != null && s.hrvBaseline) {
    const range = `${s.hrvBaseline.low}-${s.hrvBaseline.high} ms`
    if (s.hrvLastNight < s.hrvBaseline.low) {
      const nights = s.hrvBelowBaselineNights
      concerns.push(`HRV ${s.hrvLastNight} ms is BELOW the personal baseline of ${range}${nights > 1 ? ` (${nights} nights in a row)` : ''}.`)
    } else {
      normal.push(`HRV ${s.hrvLastNight} ms is within or above the personal baseline of ${range}.`)
    }
  }
  if (s.sleepLastNightMin != null && s.sleepNeedMin != null) {
    const h = r1(s.sleepLastNightMin / 60)
    const need = r1(s.sleepNeedMin / 60)
    if (s.sleepLastNightMin < s.sleepNeedMin - 60) concerns.push(`Slept ${h} h, WELL UNDER the need of ${need} h.`)
    else if (s.sleepLastNightMin < s.sleepNeedMin) normal.push(`Slept ${h} h, slightly under the need of ${need} h.`)
    else normal.push(`Slept ${h} h, which MEETS the need of ${need} h.`)
  }
  if (s.restingHr != null && s.restingHrAvg28d != null) {
    const diff = r1(s.restingHr - s.restingHrAvg28d)
    if (diff >= 3) concerns.push(`Resting heart rate ${s.restingHr} bpm is HIGHER than usual: ${diff} bpm above the 28-day average.`)
    else normal.push(`Resting heart rate ${s.restingHr} bpm is normal (28-day average ${s.restingHrAvg28d}).`)
  }
  if (s.bodyBatteryMax != null) {
    if (s.bodyBatteryMax < 50) concerns.push(`Body Battery only reached ${s.bodyBatteryMax} of 100 today.`)
    else normal.push(`Body Battery reached ${s.bodyBatteryMax} of 100 today.`)
  }
  return { concerns, normal }
}
