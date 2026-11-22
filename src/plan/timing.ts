import type { BasePlan } from './basePlan'
import type { CheckIn } from './safety'

export const runSlots = ['morning', 'midday', 'evening'] as const
export type RunSlot = typeof runSlots[number]

/** Later options conservatively use easy effort, retaining all original volume limits. */
export function planForSlot(plan: BasePlan, slot: RunSlot, feeling: CheckIn | null = null): BasePlan {
  if (plan.sessionType === 'rest') {
    return { ...plan, title: `${plan.title} · ${slot}` }
  }
  if (feeling === 'sore') return {
    ...plan, title: `Rest and recover · ${slot}`, sessionType: 'rest', intensity: 'rest',
    distanceKm: 0, targetZones: null, targetHr: null, targetPace: null,
    paceEstimated: false, effort: 'Rest and recover.', steps: [],
    reasons: ['You feel sore, so rest today.', ...plan.reasons],
  }
  const timeFactor = { morning: 1, midday: 0.9, evening: 0.75 }[slot]
  const feelingFactor = { great: 1, ok: 0.85, tired: 0.6 }[feeling ?? 'great']
  const distanceKm = Math.floor(plan.distanceKm * timeFactor * feelingFactor * 2) / 2
  if (distanceKm < 2) return {
    ...plan, title: `Rest and recover · ${slot}`, sessionType: 'rest', intensity: 'rest',
    distanceKm: 0, targetZones: null, targetHr: null, targetPace: null,
    paceEstimated: false, effort: 'Rest and recover.', steps: [],
    reasons: ['The adjusted distance is too short for a run.', ...plan.reasons],
  }
  if (slot === 'morning' && feeling !== 'tired') return {
    ...plan, title: `${plan.title} · ${slot}`, distanceKm,
    steps: plan.steps.map(step => step.distanceKm == null ? step : { ...step, distanceKm: Math.round(step.distanceKm * distanceKm / plan.distanceKm * 10) / 10 }),
    reasons: [`Distance adjusted for ${slot} and your check-in.`, ...plan.reasons],
  }
  return {
    ...plan, title: `Easy run · ${slot}`, sessionType: 'easy', intensity: 'easy',
    distanceKm,
    targetZones: { low: 2, high: 2 }, targetHr: null, targetPace: null, paceEstimated: false,
    effort: 'Easy, conversational effort.',
    steps: [{ kind: 'run', distanceKm, note: 'Relaxed and steady.' }],
    reasons: [`Distance adjusted for ${slot} and your check-in; keep the effort easy.`, ...plan.reasons],
  }
}
