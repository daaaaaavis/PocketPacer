import { dayToDate, type Activity, type DemoData } from '../data/demo'
import { weeklyVolume } from './weekly'

/**
 * Today's planned session, before any AI adjustment (Milestone 2b).
 *
 * Deterministic: the same data and day always give the same plan. It looks only at
 * training history (what has been run, how hard, how much this week). Recovery signals
 * (HRV, sleep, resting HR, Body Battery) are computed into `stats` for the AI step
 * (Milestone 3) to react to, but they don't change the base plan. Single day only:
 * no multi-week plan generation.
 */

export type SessionType = 'rest' | 'easy' | 'long' | 'strides' | 'tempo'
export type Intensity = 'rest' | 'easy' | 'moderate' | 'hard'

export interface Range {
  low: number
  high: number
}

export interface PlanStep {
  kind: 'warmup' | 'run' | 'tempo' | 'strides' | 'cooldown'
  distanceKm?: number
  repeats?: number
  seconds?: number
  note: string
}

export interface HistoryStats {
  asOfDay: number
  weekday: number // 0 = Monday … 6 = Sunday
  // Volume
  weekToDateKm: number // Monday up to and including today
  last7DaysKm: number
  lastFullWeekKm: number
  avgWeeklyKm4w: number // average of the last 4 full calendar weeks
  usualWeeklyKm: number // median of the last 4 full calendar weeks
  comebackWeek: boolean // last full week was under 70% of usual (illness, travel, taper)
  weeklyCapKm: number // safety cap: 10% above max(usual, last week), min 10 km; usual in a comeback week
  weeklyTargetKm: number // max(usual, last week); in a comeback week 75% of usual (or last week + 10%), ≤ usual
  remainingWeekKm: number
  runsLast28d: number
  usualStartHour: number | null // median start hour of runs in the last 28 days (local time)
  // Recency
  completedToday: { type: string; distanceKm: number }[]
  daysSinceRun: number | null
  daysSinceHard: number | null
  daysSinceLong: number | null
  consecutiveRunDays: number // ending yesterday
  hardShareLast28d: number // 0..1, share of runs that were hard
  // Typical values (last 28 days)
  typicalEasyKm: number | null
  longestKm28d: number | null
  // Recovery (latest values on or before today)
  hrvLastNight: number | null
  hrvBaseline: Range | null
  hrvStatus: string | null
  hrvBelowBaselineNights: number // consecutive nights ending last night
  sleepLastNightMin: number | null
  sleepNeedMin: number | null
  restingHr: number | null
  restingHrAvg28d: number | null
  bodyBatteryMax: number | null
  /** Pace vs heart rate from the last 8 weeks of runs; null when there isn't enough data */
  paceModel: PaceModel | null
}

/** Linear fit: grade-adjusted pace (sec/km) = intercept + slope × average HR (bpm) */
export interface PaceModel {
  slopeSecPerBpm: number
  interceptSec: number
  r2: number
  runs: number
  hrMin: number // lowest average HR in the data (predictions far below this are estimates)
  hrMax: number
}

export interface BasePlan {
  sessionType: SessionType
  intensity: Intensity
  title: string
  distanceKm: number // 0 for rest
  targetZones: Range | null // personal HR zone numbers, e.g. 2–2 or 3–4
  targetHr: Range | null // bpm from the user's own zone settings; null without zones
  targetPace: Range | null // sec/km for the target HR, from the user's own pace-HR trend; null without history
  /** True when targetPace extrapolates beyond the heart rates the user actually ran at */
  paceEstimated: boolean
  effort: string // words, always present (used when zones/pace are missing)
  steps: PlanStep[]
  /** Rule trace: why this session was chosen, in plain language */
  reasons: string[]
  /** Target text for every session type, so an AI-chosen type gets computed (not invented) targets */
  targetsByType: Record<SessionType, string>
  /** Middle of the easy pace range (sec/km), for turning time limits into distance; null without a pace model */
  easyPaceSecPerKm: number | null
  /** Structured easy-run targets (zone, bpm, pace), e.g. for an easier time-of-day alternative */
  easyTarget: Pick<BasePlan, 'targetZones' | 'targetHr' | 'targetPace' | 'paceEstimated'>
  stats: HistoryStats
}

const HARD_LABELS = new Set(['TEMPO', 'LACTATE_THRESHOLD', 'VO2MAX', 'ANAEROBIC_CAPACITY', 'SPEED'])
const EASY_LABELS = new Set(['RECOVERY', 'AEROBIC_BASE'])
const MIN_RUN_KM = 3

const round1 = (n: number) => Math.round(n * 10) / 10
// Round down to the nearest 0.5 km: never above a cap or target computed before rounding
const floorHalf = (n: number) => Math.floor(n * 2) / 2

function median(values: number[]): number | null {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
}

/** Fit pace against average HR over steady runs (>= 3 km) in the 8 weeks before `asOfDay`. */
export function fitPaceModel(data: DemoData, asOfDay: number): PaceModel | null {
  const pts = data.activities
    .filter((a) => a.type === 'running' && a.day < asOfDay && a.day >= asOfDay - 56 && a.distanceKm >= 3 && a.avgHr)
    .map((a) => ({ hr: a.avgHr!, pace: a.avgGradeAdjustedPaceSecPerKm ?? a.avgPaceSecPerKm }))
    .filter((p): p is { hr: number; pace: number } => p.pace != null)
  if (pts.length < 6) return null
  const n = pts.length
  const mx = pts.reduce((s, p) => s + p.hr, 0) / n
  const my = pts.reduce((s, p) => s + p.pace, 0) / n
  const sxx = pts.reduce((s, p) => s + (p.hr - mx) ** 2, 0)
  if (sxx === 0) return null
  const slope = pts.reduce((s, p) => s + (p.hr - mx) * (p.pace - my), 0) / sxx
  const intercept = my - slope * mx
  const sst = pts.reduce((s, p) => s + (p.pace - my) ** 2, 0)
  const ssr = pts.reduce((s, p) => s + (p.pace - (intercept + slope * p.hr)) ** 2, 0)
  const r2 = sst ? 1 - ssr / sst : 0
  // Faster pace at higher HR is the only sensible direction; a weak fit isn't worth using
  if (slope >= 0 || r2 < 0.2) return null
  const hrs = pts.map((p) => p.hr)
  return {
    slopeSecPerBpm: Math.round(slope * 100) / 100,
    interceptSec: Math.round(intercept * 10) / 10,
    r2: Math.round(r2 * 100) / 100,
    runs: n,
    hrMin: Math.min(...hrs),
    hrMax: Math.max(...hrs),
  }
}

/** Pace range for an HR range: fast end at the top HR, slow end at the bottom. */
function paceForHr(m: PaceModel | null, hr: Range | null): { pace: Range | null; estimated: boolean } {
  if (!m || !hr) return { pace: null, estimated: false }
  const at = (bpm: number) => Math.round(m.interceptSec + m.slopeSecPerBpm * bpm)
  return { pace: { low: at(hr.high), high: at(hr.low) }, estimated: hr.low < m.hrMin - 5 || hr.high > m.hrMax + 5 }
}

/** Monday = 0 … Sunday = 6 */
const weekdayOf = (day: number) => (dayToDate(day).getDay() + 6) % 7

export function isHard(a: Activity): boolean {
  if (a.type !== 'running') return false
  if (a.trainingEffectLabel && HARD_LABELS.has(a.trainingEffectLabel)) return true
  return (a.aerobicTrainingEffect ?? 0) >= 3.5 || (a.anaerobicTrainingEffect ?? 0) >= 2
}

function isEasyRun(a: Activity): boolean {
  return /easy|recovery|base/i.test(a.name) || (!!a.trainingEffectLabel && EASY_LABELS.has(a.trainingEffectLabel))
}

/** Personal HR range for zones lo..hi (1-based), from the user's zone floors. */
export function zoneHr(data: DemoData, lo: number, hi: number): Range | null {
  const z = data.hrZones
  if (!z) return null
  const high = hi < 5 ? z.floors[hi] - 1 : z.max
  return { low: z.floors[lo - 1], high }
}

export function computeStats(data: DemoData, asOfDay = 0): HistoryStats {
  const runs = data.activities.filter((a) => a.type === 'running' && a.day <= asOfDay)
  const before = runs.filter((a) => a.day < asOfDay)
  const last28 = before.filter((a) => a.day >= asOfDay - 28)
  const sum = (xs: Activity[]) => xs.reduce((s, a) => s + a.distanceKm, 0)

  const weekday = weekdayOf(asOfDay)
  const weekStart = asOfDay - weekday
  const fullWeeks = [1, 2, 3, 4]
    .map((k) => weekStart - 7 * k)
    .filter((start) => start >= data.range.fromDay)
    .map((start) => sum(runs.filter((a) => a.day >= start && a.day <= start + 6)))
  const lastFullWeekKm = fullWeeks[0] ?? 0
  const avgWeeklyKm4w = fullWeeks.length ? fullWeeks.reduce((s, x) => s + x, 0) / fullWeeks.length : 0
  // Median-based usual week, with a comeback target after a down week (see weekly.ts)
  const volume = weeklyVolume(fullWeeks)
  const weeklyCapKm = volume.capKm
  const weeklyTargetKm = volume.targetKm
  const weekToDateKm = sum(runs.filter((a) => a.day >= weekStart))

  const lastDay = (xs: Activity[]) => (xs.length ? asOfDay - Math.max(...xs.map((a) => a.day)) : null)
  const typicalEasyKm = median(last28.filter(isEasyRun).map((a) => a.distanceKm)) ?? median(last28.map((a) => a.distanceKm))
  const longThreshold = Math.max(12, (typicalEasyKm ?? 8) * 1.5)

  let consecutiveRunDays = 0
  while (before.some((a) => a.day === asOfDay - 1 - consecutiveRunDays)) consecutiveRunDays++

  // Recovery: latest record on or before today
  const latest = <T extends { day: number }>(rows: T[]) => [...rows].filter((r) => r.day <= asOfDay).sort((a, b) => b.day - a.day)
  const hrvRows = latest(data.hrv)
  // "Last night" means today's record; older data (e.g. an import from days ago) doesn't count
  const hrv = hrvRows[0]?.day === asOfDay ? hrvRows[0] : undefined
  let hrvBelowBaselineNights = 0
  for (const h of hrvRows) {
    const consecutive = h.day === asOfDay - hrvBelowBaselineNights
    if (!consecutive || h.lastNightAvg == null || h.baselineLow == null || h.lastNightAvg >= h.baselineLow) break
    hrvBelowBaselineNights++
  }
  const sleep = latest(data.sleep)[0]
  const dailyRows = latest(data.daily)
  const daily = dailyRows[0]
  const rhr28 = dailyRows.filter((d) => d.day > asOfDay - 28 && d.restingHr != null).map((d) => d.restingHr!)

  return {
    asOfDay,
    weekday,
    weekToDateKm: round1(weekToDateKm),
    last7DaysKm: round1(sum(runs.filter((a) => a.day > asOfDay - 7))),
    lastFullWeekKm: round1(lastFullWeekKm),
    avgWeeklyKm4w: round1(avgWeeklyKm4w),
    usualWeeklyKm: round1(volume.usualKm),
    comebackWeek: volume.comeback,
    weeklyCapKm: round1(weeklyCapKm),
    weeklyTargetKm: round1(weeklyTargetKm),
    remainingWeekKm: round1(Math.max(0, weeklyTargetKm - weekToDateKm)),
    runsLast28d: last28.length,
    usualStartHour: median(last28.map((a) => a.startHour)) != null ? Math.round(median(last28.map((a) => a.startHour))!) : null,
    completedToday: data.activities
      .filter((a) => a.day === asOfDay)
      .map((a) => ({ type: a.type, distanceKm: a.distanceKm })),
    daysSinceRun: lastDay(before),
    daysSinceHard: lastDay(before.filter(isHard)),
    daysSinceLong: lastDay(before.filter((a) => a.distanceKm >= longThreshold)),
    consecutiveRunDays,
    hardShareLast28d: last28.length ? round1(last28.filter(isHard).length / last28.length) : 0,
    typicalEasyKm: typicalEasyKm != null ? round1(typicalEasyKm) : null,
    longestKm28d: last28.length ? round1(Math.max(...last28.map((a) => a.distanceKm))) : null,
    hrvLastNight: hrv?.lastNightAvg ?? null,
    hrvBaseline: hrv?.baselineLow != null && hrv.baselineHigh != null ? { low: hrv.baselineLow, high: hrv.baselineHigh } : null,
    hrvStatus: hrv?.status ?? null,
    hrvBelowBaselineNights,
    sleepLastNightMin: sleep?.day === asOfDay ? sleep.totalMin : null,
    sleepNeedMin: sleep?.needMin ?? null,
    restingHr: daily?.day === asOfDay ? daily.restingHr : null,
    restingHrAvg28d: rhr28.length ? round1(rhr28.reduce((s, x) => s + x, 0) / rhr28.length) : null,
    bodyBatteryMax: daily?.day === asOfDay ? daily.bodyBatteryMax : null,
    paceModel: fitPaceModel(data, asOfDay),
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function planToday(data: DemoData, asOfDay = 0): BasePlan {
  const s = computeStats(data, asOfDay)
  const reasons: string[] = []
  const easyKm = s.typicalEasyKm ?? 6
  const ranToday = s.completedToday.filter((a) => a.type === 'running')
  const isWeekend = s.weekday >= 5

  if (s.comebackWeek) {
    reasons.push(
      `Coming back after a lighter week (${s.lastFullWeekKm} km vs your usual ${s.usualWeeklyKm} km), so this week aims for ${s.weeklyTargetKm} km.`,
    )
  }

  // --- 1. Pick the session type (first matching rule wins) -------------------------
  let type: SessionType
  if (ranToday.length) {
    type = 'rest'
    reasons.push(`You already ran ${round1(ranToday.reduce((t, a) => t + a.distanceKm, 0))} km today.`)
  } else if (s.remainingWeekKm < MIN_RUN_KM) {
    type = 'rest'
    reasons.push(`This week's target of ${s.weeklyTargetKm} km is already reached (${s.weekToDateKm} km so far).`)
  } else if (s.consecutiveRunDays >= 3) {
    type = 'rest'
    reasons.push(`You've run ${s.consecutiveRunDays} days in a row; a rest day lets that training sink in.`)
  } else if (s.daysSinceHard === 1) {
    type = 'easy'
    reasons.push('Yesterday was a hard session, so today stays easy.')
  } else if (isWeekend && (s.daysSinceLong == null || s.daysSinceLong >= 6)) {
    type = 'long'
    reasons.push(
      s.daysSinceLong == null
        ? 'No long run in your recent history; the weekend is a good time for one.'
        : `Your last long run was ${plural(s.daysSinceLong, 'day')} ago; the weekend is a good time for one.`,
    )
  } else if (s.daysSinceHard == null || s.daysSinceHard >= 3) {
    // Rotate quality: strides after a tempo-type week, tempo otherwise
    const recentStrides = data.activities.some((a) => a.day < asOfDay && a.day >= asOfDay - 10 && /stride/i.test(a.name))
    type = recentStrides ? 'tempo' : 'strides'
    reasons.push(
      s.daysSinceHard == null
        ? 'No hard session in your recent history, so today has some quality work.'
        : `Your last hard session was ${plural(s.daysSinceHard, 'day')} ago, so today has some quality work.`,
    )
  } else {
    type = 'easy'
    reasons.push(`Your last hard session was ${plural(s.daysSinceHard, 'day')} ago; another easy day keeps them spaced out.`)
  }

  if (type !== 'rest' && s.hardShareLast28d >= 0.6) {
    reasons.push(
      `${Math.round(s.hardShareLast28d * 100)}% of your runs in the last 4 weeks were at tempo effort or harder, so the easy parts really should be easy.`,
    )
  }

  // --- 2. Distance, capped by what's left of this week's target --------------------
  let distanceKm = 0
  if (type === 'easy') distanceKm = easyKm
  if (type === 'strides') distanceKm = easyKm
  if (type === 'tempo') distanceKm = Math.max(easyKm, 6)
  if (type === 'long') {
    const longest = s.longestKm28d ?? easyKm * 1.5
    distanceKm = Math.min(Math.max(easyKm * 1.5, s.weeklyTargetKm * 0.35), longest * 1.1)
  }
  if (type !== 'rest') {
    if (distanceKm > s.remainingWeekKm) {
      reasons.push(`Shortened to the ${s.remainingWeekKm} km left of this week's ${s.weeklyTargetKm} km target.`)
      distanceKm = s.remainingWeekKm
    }
    distanceKm = floorHalf(distanceKm)
    // A capped "long run" shorter than a proper long run is just an easy run
    if (type === 'long' && distanceKm < easyKm * 1.2) {
      type = 'easy'
      reasons.push(`That's too little for a long run, so it's an easy run instead.`)
    }
    if (distanceKm < MIN_RUN_KM) {
      type = 'rest'
      distanceKm = 0
      reasons.push(`Less than ${MIN_RUN_KM} km left of this week's target, so rest instead.`)
    }
  }

  // --- 3. Targets from the user's own zones and paces -------------------------------
  // Pace always follows the heart-rate target, via the user's own pace-HR trend. Easy paces
  // cover the upper half of zone 2 (little data exists lower down); tempo spans upper zone 3
  // to lower zone 4.
  const z2 = zoneHr(data, 2, 2)
  const easyPace = paceForHr(s.paceModel, z2 && { low: Math.round((z2.low + z2.high) / 2), high: z2.high })
  const z = data.hrZones?.floors
  const tempoHr = z ? { low: Math.round((z[2] + z[3]) / 2), high: Math.round((z[3] + z[4]) / 2) } : null
  const tempoPace = paceForHr(s.paceModel, tempoHr)
  const byType: Record<SessionType, Omit<BasePlan, 'sessionType' | 'distanceKm' | 'reasons' | 'targetsByType' | 'easyPaceSecPerKm' | 'easyTarget' | 'stats'>> = {
    rest: {
      intensity: 'rest',
      title: 'Rest day',
      targetZones: null,
      targetHr: null,
      targetPace: null,
      paceEstimated: false,
      effort: 'No running. An easy walk or mobility work is fine.',
      steps: [],
    },
    easy: {
      intensity: 'easy',
      title: 'Easy run',
      targetZones: { low: 2, high: 2 },
      targetHr: z2,
      targetPace: easyPace.pace,
      paceEstimated: easyPace.estimated,
      effort: 'Conversational: you could talk in full sentences.',
      steps: [{ kind: 'run', distanceKm, note: 'Relaxed and steady the whole way.' }],
    },
    long: {
      intensity: 'easy',
      title: 'Long run',
      targetZones: { low: 2, high: 2 },
      targetHr: z2,
      targetPace: easyPace.pace,
      paceEstimated: easyPace.estimated,
      effort: 'Easy and patient; slower than you think for the first half.',
      steps: [{ kind: 'run', distanceKm, note: 'Steady, easy effort. Take water if it is longer than an hour.' }],
    },
    strides: {
      intensity: 'moderate',
      title: 'Easy run with strides',
      targetZones: { low: 2, high: 2 },
      targetHr: z2,
      targetPace: easyPace.pace,
      paceEstimated: easyPace.estimated,
      effort: 'Easy run, then short relaxed fast bursts with full recovery.',
      steps: [
        { kind: 'run', distanceKm: Math.max(0, distanceKm - 1), note: 'Easy, conversational.' },
        { kind: 'strides', repeats: 6, seconds: 20, note: 'Quick, relaxed strides; walk or jog 60 s between.' },
        { kind: 'cooldown', distanceKm: 1, note: 'Easy jog.' },
      ],
    },
    tempo: {
      intensity: 'hard',
      title: 'Tempo run',
      targetZones: { low: 3, high: 4 },
      targetHr: tempoHr,
      targetPace: tempoPace.pace,
      paceEstimated: tempoPace.estimated,
      effort: 'Comfortably hard: you could say a few words, not sentences.',
      steps: [
        { kind: 'warmup', distanceKm: 2, note: 'Easy jog.' },
        { kind: 'tempo', distanceKm: Math.max(1, distanceKm - 4), note: 'Steady tempo effort.' },
        { kind: 'cooldown', distanceKm: 2, note: 'Easy jog.' },
      ],
    },
  }

  if (!data.hrZones && type !== 'rest') reasons.push('No heart-rate zones available, so the target is described by feel.')

  const targetsByType = Object.fromEntries(
    (Object.keys(byType) as SessionType[]).map((t) => [t, targetText(byType[t])]),
  ) as Record<SessionType, string>

  const easyPaceSecPerKm = easyPace.pace ? Math.round((easyPace.pace.low + easyPace.pace.high) / 2) : null

  const { targetZones, targetHr, targetPace, paceEstimated } = byType.easy
  const easyTarget = { targetZones, targetHr, targetPace, paceEstimated }

  return { sessionType: type, distanceKm, ...byType[type], reasons, targetsByType, easyPaceSecPerKm, easyTarget, stats: s }
}

const paceText = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`

/** "Zone 2 (119-138 bpm), 5:53-6:23 /km", or the effort in words when zones/paces are missing */
function targetText(t: Pick<BasePlan, 'targetZones' | 'targetHr' | 'targetPace' | 'paceEstimated' | 'effort' | 'intensity'>): string {
  if (t.intensity === 'rest') return 'Rest'
  const parts: string[] = []
  if (t.targetZones && t.targetHr) {
    const z = t.targetZones.low === t.targetZones.high ? `${t.targetZones.low}` : `${t.targetZones.low}-${t.targetZones.high}`
    parts.push(`Zone ${z} (${t.targetHr.low}-${t.targetHr.high} bpm)`)
  }
  if (t.targetPace) {
    parts.push(`${t.paceEstimated ? 'about ' : ''}${paceText(t.targetPace.low)}-${paceText(t.targetPace.high)} /km`)
  }
  return parts.join(', ') || t.effort
}
