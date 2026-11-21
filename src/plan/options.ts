import type { BasePlan, SessionType } from './basePlan'
import { limitsFor, type CheckIn } from './safety'
import { recoverySignals } from './signals'

/**
 * Today's sensible options, computed in code. The AI picks one and explains it, so a small
 * on-device model never has to invent a distance or session type.
 *
 * Readiness decides which options are offered:
 * - good: no recovery concerns and check-in great/OK/none → keep, or slightly shorter
 * - mild: one concern, or check-in tired → shorter, easier, or rest
 * - poor: two or more concerns, or check-in sore → easy at half distance, shorter still, or rest
 * The first option is the sensible default for that readiness.
 */

export type Readiness = 'good' | 'mild' | 'poor'

export interface PlanOption {
  id: string // "A", "B", …
  sessionType: SessionType
  distanceKm: number
  label: string
}

const MIN_RUN_KM = 2
const floorHalf = (n: number) => Math.floor(n * 2) / 2

const NAMES: Record<SessionType, string> = {
  rest: 'rest day',
  easy: 'easy run',
  long: 'long run',
  strides: 'easy run with strides',
  tempo: 'tempo run',
}

export function readinessOf(plan: BasePlan, checkIn: CheckIn | null): Readiness {
  const concerns = recoverySignals(plan).concerns.length
  if (checkIn === 'sore' || concerns >= 2) return 'poor'
  if (checkIn === 'tired' || concerns === 1) return 'mild'
  return 'good'
}

export function buildOptions(plan: BasePlan, checkIn: CheckIn | null): { readiness: Readiness; options: PlanOption[] } {
  const readiness = readinessOf(plan, checkIn)
  const limits = limitsFor(plan, checkIn)
  const planned = plan.sessionType
  const km = plan.distanceKm

  const candidates: { sessionType: SessionType; distanceKm: number; label: string }[] = []
  const add = (sessionType: SessionType, distanceKm: number, how: string) =>
    candidates.push({ sessionType, distanceKm: sessionType === 'rest' ? 0 : floorHalf(distanceKm), label: how })

  if (planned === 'rest') {
    add('rest', 0, 'Rest day as planned')
  } else if (readiness === 'good') {
    add(planned, km, `Keep the planned ${NAMES[planned]}`)
    add(planned, km * 0.85, `Slightly shorter ${NAMES[planned]}`)
  } else if (readiness === 'mild') {
    add(planned, km * 0.75, `Shorter ${NAMES[planned]}`)
    add('easy', km * 0.75, 'Easy run instead, a bit shorter')
    add('easy', km * 0.5, 'Easy run at half the distance')
    add('rest', 0, 'Rest day instead')
  } else {
    add('easy', km * 0.5, 'Easy run at half the distance')
    add('easy', km * 0.35, 'Short easy run')
    add('rest', 0, 'Rest day instead')
  }

  // Keep only what the safety limits allow, drop runs that are too short, remove duplicates
  const seen = new Set<string>()
  const options = candidates
    .filter((c) => limits.allowedTypes.includes(c.sessionType))
    .map((c) => ({ ...c, distanceKm: Math.min(c.distanceKm, limits.maxDistanceKm) }))
    .filter((c) => c.sessionType === 'rest' || c.distanceKm >= MIN_RUN_KM)
    .filter((c) => {
      const key = `${c.sessionType}:${c.distanceKm}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .map((c, i) => ({
      id: String.fromCharCode(65 + i),
      sessionType: c.sessionType,
      distanceKm: c.distanceKm,
      label: c.sessionType === 'rest' ? c.label : `${c.label}: ${c.distanceKm} km`,
    }))

  // There is always at least one option: rest
  if (!options.length) options.push({ id: 'A', sessionType: 'rest', distanceKm: 0, label: 'Rest day' })
  return { readiness, options }
}
