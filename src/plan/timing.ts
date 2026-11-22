import type { BasePlan } from './basePlan'

export const runSlots = ['morning', 'midday', 'evening'] as const
export type RunSlot = typeof runSlots[number]

/**
 * Adjust the planned session for the time of day only (docs/workout-timing.md).
 * Morning keeps the plan; midday and evening use a shorter easy alternative with the user's own
 * easy targets (zone 2 bpm and pace).
 *
 * The check-in is deliberately NOT applied here: the AI step and the safety rules handle it
 * (sore → rest or easy at ≤ half, tired → no tempo/strides), so it only counts once.
 */
export function planForSlot(plan: BasePlan, slot: RunSlot): BasePlan {
  if (plan.sessionType === 'rest') {
    return { ...plan, title: `${plan.title} · ${slot}` }
  }
  const timeFactor = { morning: 1, midday: 0.9, evening: 0.75 }[slot]
  const distanceKm = Math.floor(plan.distanceKm * timeFactor * 2) / 2
  if (distanceKm < 2) return {
    ...plan, title: `Rest and recover · ${slot}`, sessionType: 'rest', intensity: 'rest',
    distanceKm: 0, targetZones: null, targetHr: null, targetPace: null,
    paceEstimated: false, effort: 'Rest and recover.', steps: [],
    reasons: ['The adjusted distance is too short for a run.', ...plan.reasons],
  }
  if (slot === 'morning') return {
    ...plan, title: `${plan.title} · ${slot}`, distanceKm,
    steps: plan.steps.map(step => step.distanceKm == null ? step : { ...step, distanceKm: Math.round(step.distanceKm * distanceKm / plan.distanceKm * 10) / 10 }),
  }
  // Fall back to a zone-2 label when the plan has no structured easy targets (e.g. no HR zones)
  const easy = plan.easyTarget ?? { targetZones: { low: 2, high: 2 }, targetHr: null, targetPace: null, paceEstimated: false }
  return {
    ...plan, title: `Easy run · ${slot}`, sessionType: 'easy', intensity: 'easy',
    distanceKm,
    ...easy,
    effort: 'Easy, conversational effort.',
    steps: [{ kind: 'run', distanceKm, note: 'Relaxed and steady.' }],
    reasons: [
      plan.intensity === 'easy'
        ? `A bit shorter for the ${slot}.`
        : `Shorter and easy for the ${slot}: harder sessions are best kept for the morning.`,
      ...plan.reasons,
    ],
  }
}
