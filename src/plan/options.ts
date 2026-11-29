import type { BasePlan, SessionType } from './basePlan'
import { limitsFor, type CheckIn } from './safety'
import { recoverySignals } from './signals'

/**
 * Today's bounds for the AI, computed in code. The AI chooses the session type and the exact
 * distance inside them, and explains why.
 *
 * Readiness decides the range (share of the planned distance):
 * - good: no recovery concerns, check-in great/OK/none → 85–100%
 * - mild: one concern, or check-in tired → 50–85%, or rest
 * - poor: two or more concerns, or check-in sore → 0–50%, or rest
 * The maximum is a hard safety cap (also enforced by the safety rules). The minimum only
 * applies without an athlete note or weather warning: going shorter is always safe, and a note
 * such as "only 30 minutes" or a thunderstorm is a valid reason. Typical choices are listed as anchors for a small model.
 */

export type Readiness = 'good' | 'mild' | 'poor'

export interface Bounds {
  readiness: Readiness
  allowedTypes: SessionType[]
  minKm: number
  maxKm: number
  /** Typical choices for this readiness, shown to the model as examples */
  typical: string[]
}

const MIN_RUN_KM = 2
const floorHalf = (n: number) => Math.floor(n * 2) / 2
const ceilHalf = (n: number) => Math.ceil(n * 2) / 2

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

/**
 * @param flexible true when there is an athlete note or a weather warning: both are valid reasons
 *   to go shorter than usual or rest, so the minimum is dropped and rest is allowed.
 * @param hasNote true when there is an athlete note (on a rest day it may ask for a run)
 */
export function boundsFor(plan: BasePlan, checkIn: CheckIn | null, flexible: boolean, hasNote = false): Bounds {
  const readiness = readinessOf(plan, checkIn)
  const limits = limitsFor(plan, checkIn)
  const km = plan.distanceKm
  const planned = plan.sessionType

  if (planned === 'rest') {
    // An optional easy run is only offered when there is a note (the athlete may be asking to run);
    // the safety step keeps it only if the AI reads the note as wanting to run.
    if (hasNote && limits.maxDistanceKm >= MIN_RUN_KM) {
      return {
        readiness, allowedTypes: ['rest', 'easy'], minKm: 0, maxKm: limits.maxDistanceKm,
        typical: ['Rest day as planned', `If you want to run: easy ${limits.maxDistanceKm} km`],
      }
    }
    return { readiness, allowedTypes: ['rest'], minKm: 0, maxKm: 0, typical: ['Rest day as planned'] }
  }

  const share = { good: [0.85, 1], mild: [0.5, 0.85], poor: [0, 0.5] }[readiness]
  const maxKm = floorHalf(Math.min(km * share[1], limits.maxDistanceKm))
  let minKm = flexible ? 0 : ceilHalf(km * share[0])
  if (minKm < MIN_RUN_KM) minKm = 0
  minKm = Math.min(minKm, maxKm)

  // Rest is offered when readiness is reduced, or with a note or weather warning
  let allowedTypes = limits.allowedTypes.filter((t) => t !== 'rest' || readiness !== 'good' || flexible)
  if (maxKm < MIN_RUN_KM) allowedTypes = ['rest']

  const typical =
    readiness === 'good'
      ? [`Keep the planned ${NAMES[planned]}: ${maxKm} km`, `Slightly shorter: ${floorHalf(km * 0.85)} km`]
      : readiness === 'mild'
        ? [`Shorter ${NAMES[planned]}: ${floorHalf(km * 0.75)} km`, `Easy run: ${floorHalf(km * 0.6)} km`, 'Rest day']
        : [`Easy run at half the distance: ${floorHalf(km * 0.5)} km`, `Short easy run: ${floorHalf(km * 0.35)} km`, 'Rest day']

  return { readiness, allowedTypes, minKm, maxKm, typical: typical.filter((t) => !t.endsWith(' 0 km')) }
}
