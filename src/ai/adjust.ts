import { z } from 'zod'
import type { BasePlan } from '../plan/basePlan'
import { buildOptions, type PlanOption, type Readiness } from '../plan/options'
import { applySafetyRules, type CheckIn, type Session } from '../plan/safety'
import { recoverySignals } from '../plan/signals'
import { generateStructured, type AiResult } from './hybrid'

export type { CheckIn }

/**
 * Milestone 3: the AI adjusts today's planned session. Every case goes through the model.
 *
 * Designed for a small on-device model:
 * - No raw Garmin data. Code turns numbers into statements with the verdict already included
 *   ("HRV 50 ms is BELOW the personal baseline 55-76 ms").
 * - Code lists today's sensible options (plan/options.ts). The model picks one and writes the
 *   reason, so it never invents a distance or session type. Worked examples in the prompt.
 * - Targets (zone, bpm, pace) always come from code.
 * The answer is validated (Zod + consistency check, one retry); the safety rules apply after.
 * If the AI fails, the planned session is shown as-is (safety rules only).
 *
 * The final result keeps the AGENTS.md contract { session_type, distance_km,
 * target_pace_or_effort, reason }: code fills type, distance and targets from the chosen option.
 */

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const CHECK_IN_TEXT: Record<CheckIn, string> = {
  great: 'The athlete says they feel great.',
  ok: 'The athlete says they feel OK.',
  tired: 'The athlete says they feel tired.',
  sore: 'The athlete says they feel sore.',
}
const READINESS_TEXT: Record<Readiness, string> = {
  good: 'Good: nothing suggests changing the plan.',
  mild: 'Somewhat reduced: one warning sign.',
  poor: 'Poor: several warning signs, or soreness.',
}

/** The exact input the model sees. Every field is described in SYSTEM_PROMPT below. */
export function buildAiInput(plan: BasePlan, checkIn: CheckIn | null) {
  const s = plan.stats
  const signals = recoverySignals(plan)
  const { readiness, options } = buildOptions(plan, checkIn)
  return {
    planned_session: `${plan.title}, ${plan.distanceKm} km (${WEEKDAYS[s.weekday]}). ${plan.reasons[0] ?? ''}`.trim(),
    check_in: checkIn ? CHECK_IN_TEXT[checkIn] : 'No check-in given.',
    recovery_concerns: signals.concerns,
    recovery_normal: signals.normal,
    readiness: READINESS_TEXT[readiness],
    weather: null, // Milestone 2c
    options: options.map((o) => `${o.id}: ${o.label}`),
  }
}

export type AiInput = ReturnType<typeof buildAiInput>

export const SYSTEM_PROMPT = `You are a supportive running coach. Code has already checked the athlete's recovery and listed today's sensible options. Pick ONE option and explain it.

Input (JSON):
- planned_session: the run planned from the athlete's training history.
- check_in: what the athlete said about how they feel.
- recovery_concerns: signals that are worse than usual. Empty means there are none.
- recovery_normal: signals that are fine.
- readiness: the overall verdict.
- options: the choices. The first one is the usual choice for this readiness.

Choose the first option unless the facts clearly point to another one.

reason: ONE sentence, at most 25 words, to the athlete as "you".
- If check_in says how they feel, mention it.
- Mention the most important fact from recovery_concerns, or say recovery looks normal if it is empty.
- Only use facts from the input. Never invent facts or change their direction (BELOW stays below, HIGHER stays higher).
- HRV is a concern when it is LOWER than the baseline. Resting heart rate is a concern when it is HIGHER than usual. Give each its own direction; never write that both are low.
- If you mention a distance, use the chosen option's distance.

Examples:
1) check_in "feel great", recovery_concerns [], options ["A: Keep the planned tempo run: 8 km", "B: Slightly shorter tempo run: 6.5 km"]
   {"option":"A","reason":"You feel great and your recovery looks normal, so keep today's 8 km tempo run as planned."}
2) check_in "No check-in given.", recovery_concerns ["Slept 5.9 h, WELL UNDER the need of 8 h."], options ["A: Shorter long run: 12 km", "B: Easy run instead, a bit shorter: 12 km", "C: Easy run at half the distance: 8 km", "D: Rest day instead"]
   {"option":"A","reason":"You slept only 5.9 hours, well under your 8-hour need, so shorten the long run to 12 km."}
3) check_in "feel sore", recovery_concerns ["HRV 48 ms is BELOW the personal baseline of 55-76 ms."], options ["A: Easy run at half the distance: 5 km", "B: Short easy run: 3.5 km", "C: Rest day instead"]
   {"option":"C","reason":"You feel sore and your HRV is below your baseline, so a rest day will help you recover."}
4) check_in "feel great", recovery_concerns ["HRV 50 ms is BELOW the personal baseline of 55-76 ms.", "Resting heart rate 54 bpm is HIGHER than usual: 3.8 bpm above the 28-day average."], options ["A: Easy run at half the distance: 7.5 km", "B: Short easy run: 5 km", "C: Rest day instead"]
   {"option":"A","reason":"You feel great, but your HRV is below your baseline and your resting heart rate is higher than usual, so keep it to an easy 7.5 km."}

Answer with JSON only.`

/** JSON Schema for the answer, shared by the on-device and cloud paths. */
function outputSchema(options: PlanOption[]) {
  return {
    type: 'object',
    properties: {
      option: { type: 'string', enum: options.map((o) => o.id) },
      reason: { type: 'string' },
    },
    required: ['option', 'reason'],
  }
}

const AiOutput = z.object({
  option: z.string().min(1).max(2),
  reason: z.string().min(1).max(400),
})

/** Reject answers whose reason contradicts the chosen option or the facts. */
function consistencyError(reason: string, chosen: PlanOption, plan: BasePlan): string | null {
  const kms = [...reason.matchAll(/(\d+(?:\.\d+)?)\s?(?:km|kilometers?)\b/gi)].map((m) => Number(m[1]))
  const allowedKm = [chosen.distanceKm, plan.distanceKm] // mentioning the original plan is fine
  if (kms.some((k) => !allowedKm.some((a) => Math.abs(k - a) < 0.25))) {
    return `reason mentions ${kms.join('/')} km but the chosen option is ${chosen.distanceKm} km`
  }
  // Direction checks look only at the clause that names the signal, so "HRV is below baseline
  // and your resting heart rate is higher" doesn't count "higher" against HRV.
  const clauses = reason.split(/[,;.]|\b(?:and|but|so|while|although|though)\b/i)
  const says = (subject: RegExp, words: RegExp) => clauses.some((c) => subject.test(c) && words.test(c))
  const s = plan.stats
  if (s.restingHr != null && s.restingHrAvg28d != null && s.restingHr > s.restingHrAvg28d + 2
    && says(/resting (hr|heart rate)/i, /\b(lower|low|below|down|normal)\b/i)) {
    return 'reason says resting HR is low or normal, but it is higher than usual'
  }
  if (s.hrvLastNight != null && s.hrvBaseline && s.hrvLastNight < s.hrvBaseline.low
    && says(/\bHRV\b/i, /\b(high|higher|above|good|normal|fine)\b/i)) {
    return 'reason says HRV is fine, but it is below baseline'
  }
  return null
}

export interface AttemptLog {
  /** Raw model text, or null when the call itself failed */
  text: string | null
  source: AiResult['source'] | null
  ms: number | null
  /** Why this attempt was rejected; null if it was accepted */
  error: string | null
}

export interface AdjustResult {
  /** Final session after the safety rules */
  session: Session
  /** The option the model picked, as a session BEFORE the safety rules (null for fallback) */
  proposal: Session | null
  /** The options offered to the model, and the one it picked */
  options: PlanOption[]
  chosenOption: string | null
  readiness: Readiness
  /** Every model call, in order, for debugging */
  log: AttemptLog[]
  /** 'ai' = model answer used; 'fallback' = planned session shown without AI */
  kind: 'ai' | 'fallback'
  source: AiResult['source'] | null
  ms: number | null
  attempts: number
  safetyNotes: string[]
  /** Why the AI wasn't used (fallback only) */
  error: string | null
  /** The model's choice was kept but its wording was rejected twice, so code wrote the reason */
  reasonByCode: boolean
  input: AiInput
}

/** A hung model call must not leave the UI spinning forever. */
const CALL_TIMEOUT_MS = 60_000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`the model did not answer within ${ms / 1000} s`)), ms)
    promise.then(
      (v) => (clearTimeout(timer), resolve(v)),
      (e) => (clearTimeout(timer), reject(e)),
    )
  })
}

export async function adjustPlan(plan: BasePlan, checkIn: CheckIn | null, allowCloud: boolean): Promise<AdjustResult> {
  const input = buildAiInput(plan, checkIn)
  const { readiness, options } = buildOptions(plan, checkIn)
  const request = {
    system: SYSTEM_PROMPT,
    schema: outputSchema(options),
    prompt: `Pick today's option.\n${JSON.stringify(input)}`,
  }
  const base = { options, readiness, input }

  const log: AttemptLog[] = []
  let lastError = 'unknown error'
  // A valid option whose reason was rejected: if the retry fails too, keep the choice
  let validChoice: { chosen: PlanOption; result: AiResult } | null = null
  let prompt = request.prompt

  for (let attempt = 1; attempt <= 2; attempt++) {
    let result: AiResult
    try {
      result = await withTimeout(generateStructured({ ...request, prompt }, allowCloud), CALL_TIMEOUT_MS)
    } catch (e) {
      // Model unavailable (e.g. no on-device model and no cloud consent): don't retry
      const error = e instanceof Error ? e.message : String(e)
      log.push({ text: null, source: null, ms: null, error })
      return fallback(plan, checkIn, base, attempt, error, log)
    }
    try {
      const out = AiOutput.parse(JSON.parse(result.text))
      const chosen = options.find((o) => o.id === out.option)
      if (!chosen) throw new Error(`unknown option "${out.option}"`)
      const inconsistent = consistencyError(out.reason, chosen, plan)
      if (inconsistent) {
        validChoice = { chosen, result }
        throw new Error(inconsistent)
      }
      log.push({ text: result.text, source: result.source, ms: result.ms, error: null })
      return accept(plan, checkIn, base, chosen, out.reason, result, attempt, log, false)
    } catch (e) {
      lastError = `invalid answer: ${e instanceof Error ? e.message.slice(0, 200) : String(e)}`
      log.push({ text: result.text, source: result.source, ms: result.ms, error: lastError })
      // Tell the model what was wrong instead of resending the identical prompt
      prompt = `${request.prompt}\n\nYour previous answer was rejected: ${lastError.replace('invalid answer: ', '')}. Answer again and fix this.`
    }
  }

  if (validChoice) {
    // The choice was fine, only the wording wasn't: keep the choice, write the reason in code
    const { chosen, result } = validChoice
    return accept(plan, checkIn, base, chosen, codeReason(plan, checkIn, chosen), result, 2, log, true)
  }
  return fallback(plan, checkIn, base, 2, lastError, log)
}

function accept(
  plan: BasePlan,
  checkIn: CheckIn | null,
  base: Pick<AdjustResult, 'options' | 'readiness' | 'input'>,
  chosen: PlanOption,
  reason: string,
  result: AiResult,
  attempts: number,
  log: AttemptLog[],
  reasonByCode: boolean,
): AdjustResult {
  const proposal: Session = {
    sessionType: chosen.sessionType,
    distanceKm: chosen.distanceKm,
    targetPaceOrEffort: plan.targetsByType[chosen.sessionType],
    reason,
  }
  const { session, notes } = applySafetyRules(plan, proposal, checkIn)
  return {
    ...base, session, proposal, chosenOption: chosen.id, log, kind: 'ai', source: result.source,
    ms: result.ms, attempts, safetyNotes: notes, error: null, reasonByCode,
  }
}

/** Plain, always-correct reason for when the model's wording was rejected twice. */
function codeReason(plan: BasePlan, checkIn: CheckIn | null, chosen: PlanOption): string {
  const s = plan.stats
  const facts: string[] = []
  if (checkIn) facts.push(`you feel ${checkIn === 'ok' ? 'OK' : checkIn}`)
  if (s.hrvLastNight != null && s.hrvBaseline && s.hrvLastNight < s.hrvBaseline.low) facts.push('your HRV is below your baseline')
  if (s.restingHr != null && s.restingHrAvg28d != null && s.restingHr >= s.restingHrAvg28d + 3) {
    facts.push('your resting heart rate is higher than usual')
  }
  if (s.sleepLastNightMin != null && s.sleepNeedMin != null && s.sleepLastNightMin < s.sleepNeedMin - 60) {
    facts.push('you slept well under your need')
  }
  if (s.bodyBatteryMax != null && s.bodyBatteryMax < 50) facts.push('your Body Battery is low')
  if (facts.length === (checkIn ? 1 : 0)) facts.push('your recovery looks normal')
  const what = chosen.sessionType === 'rest'
    ? 'a rest day'
    : chosen.label.replace(/^(.)/, (c) => c.toLowerCase()).replace(/: ([\d.]+) km$/, ' ($1 km)')
  const joined = facts.length > 1 ? `${facts.slice(0, -1).join(', ')} and ${facts.at(-1)}` : facts[0]
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}, so today: ${what}.`
}

function fallback(
  plan: BasePlan,
  checkIn: CheckIn | null,
  base: Pick<AdjustResult, 'options' | 'readiness' | 'input'>,
  attempts: number,
  error: string,
  log: AttemptLog[],
): AdjustResult {
  const { session, notes } = applySafetyRules(
    plan,
    { sessionType: plan.sessionType, distanceKm: plan.distanceKm, targetPaceOrEffort: '', reason: "The AI couldn't give a usable answer, so this is your plan with the safety rules applied." },
    checkIn,
  )
  return {
    ...base, session, proposal: null, chosenOption: null, log, kind: 'fallback', source: null, ms: null,
    attempts, safetyNotes: notes, error, reasonByCode: false,
  }
}
