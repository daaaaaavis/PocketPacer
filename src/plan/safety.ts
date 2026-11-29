import type { BasePlan, SessionType } from './basePlan'
import { recoverySignals } from './signals'

/**
 * Hard-coded safety rules, applied AFTER the AI and never overridden by it (see AGENTS.md):
 * - never longer than the planned distance
 * - never above the weekly cap (10% above the usual week or last week; the usual week after a down week)
 * - never a harder session type than planned
 * - "sore" or 2+ recovery concerns → rest or an easy run of at most half the plan;
 *   "tired" → no tempo or strides
 * - planned rest day → rest, or (only when the note asks to run and readiness allows) a short easy run
 * - rest is always allowed
 * The same limits are sent to the model, so it can choose within them.
 */

export type CheckIn = 'great' | 'ok' | 'tired' | 'sore'

export interface Session {
  sessionType: SessionType
  distanceKm: number
  targetPaceOrEffort: string
  reason: string
}

export interface Limits {
  allowedTypes: SessionType[]
  maxDistanceKm: number
  /** Plain-language reasons for limits beyond the plan itself */
  why: string[]
}

const MIN_RUN_KM = 2

/** How demanding a session type is. Long runs are easy effort but count as more than easy. */
const RANK: Record<SessionType, number> = { rest: 0, easy: 1, long: 2, strides: 2, tempo: 3 }

const floorHalf = (n: number) => Math.floor(n * 2) / 2

/**
 * On a planned rest day: the longest optional easy run allowed when the athlete asks for one,
 * or 0 when the rest day should stand (already ran today, tired/sore, any recovery concern, or
 * no room left under the weekly cap). Shorter after 3+ days in a row.
 */
export function optionalRunKm(base: BasePlan, checkIn: CheckIn | null): number {
  const s = base.stats
  if (base.sessionType !== 'rest') return 0
  if (s.completedToday.some((a) => a.type === 'running')) return 0
  if (checkIn === 'tired' || checkIn === 'sore') return 0
  if (recoverySignals(base).concerns.length) return 0
  const easyKm = s.typicalEasyKm ?? 6
  const capLeft = Math.max(0, s.weeklyCapKm - s.weekToDateKm)
  const km = floorHalf(Math.min(easyKm * (s.consecutiveRunDays >= 3 ? 0.5 : 0.75), capLeft))
  return km >= MIN_RUN_KM ? km : 0
}

export function limitsFor(base: BasePlan, checkIn: CheckIn | null): Limits {
  const why: string[] = []
  if (base.sessionType === 'rest') {
    const optional = optionalRunKm(base, checkIn)
    if (!optional) return { allowedTypes: ['rest'], maxDistanceKm: 0, why }
    why.push(`Planned rest day: an optional easy run of up to ${optional} km if you want one.`)
    return { allowedTypes: ['rest', 'easy'], maxDistanceKm: optional, why }
  }

  // The planned type or anything easier; "long" only when a long run was planned
  let allowedTypes = (Object.keys(RANK) as SessionType[]).filter(
    (t) => t === 'rest' || t === base.sessionType || (RANK[t] < RANK[base.sessionType] && t !== 'long'),
  )
  const capLeft = Math.max(0, base.stats.weeklyCapKm - base.stats.weekToDateKm)
  let maxDistanceKm = floorHalf(Math.min(base.distanceKm, capLeft))

  const concerns = recoverySignals(base).concerns.length
  if (checkIn === 'sore' || concerns >= 2) {
    allowedTypes = allowedTypes.filter((t) => t === 'rest' || t === 'easy')
    maxDistanceKm = floorHalf(Math.min(maxDistanceKm, base.distanceKm / 2))
    why.push(
      checkIn === 'sore'
        ? 'You said you feel sore: rest, or an easy run of at most half the planned distance.'
        : `${concerns} recovery signals are worse than usual: rest, or an easy run of at most half the planned distance.`,
    )
  }
  if (checkIn === 'tired') {
    allowedTypes = allowedTypes.filter((t) => t !== 'tempo' && t !== 'strides')
    why.push('You said you feel tired: no tempo or strides today.')
  }
  return { allowedTypes, maxDistanceKm, why }
}

export function applySafetyRules(
  base: BasePlan,
  proposal: Session,
  checkIn: CheckIn | null,
): { session: Session; notes: string[] } {
  const notes: string[] = []
  const s: Session = { ...proposal }
  const limits = limitsFor(base, checkIn)

  if (!limits.allowedTypes.includes(s.sessionType)) {
    // Fall back to the planned type if allowed, otherwise the easiest running option
    const replacement = limits.allowedTypes.includes(base.sessionType)
      ? base.sessionType
      : limits.allowedTypes.includes('easy') ? 'easy' : 'rest'
    notes.push(`A ${s.sessionType} session isn't allowed today; changed to ${replacement}.`)
    s.sessionType = replacement
  }

  if (!Number.isFinite(s.distanceKm) || s.distanceKm < 0) s.distanceKm = 0
  if (s.distanceKm > limits.maxDistanceKm) {
    notes.push(`Capped at ${limits.maxDistanceKm} km (was ${s.distanceKm} km).`)
    s.distanceKm = limits.maxDistanceKm
  }
  s.distanceKm = floorHalf(s.distanceKm) // round down only, never above what was suggested

  if (s.sessionType === 'rest') {
    s.distanceKm = 0
  } else if (s.distanceKm < MIN_RUN_KM) {
    notes.push(`Under ${MIN_RUN_KM} km isn't worth lacing up for, so this became a rest day.`)
    s.sessionType = 'rest'
    s.distanceKm = 0
  }

  // Targets always come from the user's own zones and paces, never from the model
  s.targetPaceOrEffort = base.targetsByType[s.sessionType]

  return { session: s, notes }
}
