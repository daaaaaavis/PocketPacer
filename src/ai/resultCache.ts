import type { BasePlan } from '../plan/basePlan'
import { SYSTEM_PROMPT, buildAiInput, type AdjustResult, type CheckIn } from './adjust'
import type { Tone } from '../lib/tone'

/**
 * Saved AI results, so switching check-ins or reloading doesn't regenerate.
 *
 * The key is a hash of exactly what the model receives (input + system prompt), so a new
 * day, different data or a changed prompt automatically gets a fresh answer. Stored in this
 * browser only (localStorage); failures are ignored and the app works without it.
 * Only real AI answers are saved, not fallbacks.
 */

const PREFIX = 'pocketpacer.adjust.v1:'

export interface SavedResult {
  result: AdjustResult
  savedAt: string // ISO time
}

export const CHECK_IN_ORDER: (CheckIn | null)[] = [null, 'great', 'ok', 'tired', 'sore']

/** FNV-1a, 32 bit: short stable key, not for security */
function hash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

function keyFor(plan: BasePlan, checkIn: CheckIn | null, note: string | null, tone: Tone): string {
  return PREFIX + hash(JSON.stringify(buildAiInput(plan, checkIn, note, tone)) + SYSTEM_PROMPT)
}

export function loadResult(plan: BasePlan, checkIn: CheckIn | null, note: string | null, tone: Tone = 'Neutral'): SavedResult | null {
  try {
    const raw = localStorage.getItem(keyFor(plan, checkIn, note, tone))
    return raw ? (JSON.parse(raw) as SavedResult) : null
  } catch {
    return null
  }
}

export function saveResult(plan: BasePlan, checkIn: CheckIn | null, note: string | null, result: AdjustResult, tone: Tone = 'Neutral'): SavedResult {
  const saved = { result, savedAt: new Date().toISOString() }
  if (result.kind === 'ai') {
    try {
      localStorage.setItem(keyFor(plan, checkIn, note, tone), JSON.stringify(saved))
    } catch {
      /* storage full or unavailable: keep it for this session only */
    }
  }
  return saved
}

/** Saved results for every check-in option of this plan and note (null where nothing is saved). */
export function loadAll(plan: BasePlan, note: string | null, tone: Tone = 'Neutral'): { checkIn: CheckIn | null; saved: SavedResult | null }[] {
  return CHECK_IN_ORDER.map((checkIn) => ({ checkIn, saved: loadResult(plan, checkIn, note, tone) }))
}

export function clearAll(): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}
