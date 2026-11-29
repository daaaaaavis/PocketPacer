// Alter the anonymised demo data so it no longer shows the donor's real health values.
//
//   node scripts/demo-alter.mjs            # rewrites src/data/demo.json in place
//
// Run it once, right after `scripts/garmin-anonymise.mjs`. It is deterministic (fixed seed) and refuses
// to run twice on the same file. The pattern of the 12 weeks stays realistic, but every health value is
// shifted, scaled or jittered:
// - heart rate (zones, max, activity/daily/sleep HR): one consistent transform, so zones still fit
// - HRV and its baseline: scaled together (status stays consistent); VO2 max: shifted
// - runs: distance ±6 %, pace 4 % slower, duration/zone minutes follow; form metrics, power, load,
//   elevation, calories jittered; start hour moved by up to an hour within the same time of day
// - daily steps, stress, Body Battery, intensity minutes, calories; sleep length, stages, score, need,
//   stress and breathing: jittered
// Unchanged: relative days, workout types/labels, training-effect values (they classify hard sessions).

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const FILE = fileURLToPath(new URL('../src/data/demo.json', import.meta.url))
export const MARK = 'Values altered from real data'
/** Chosen so the demo's day-by-day plans and recovery verdicts match the unaltered data closely. */
export const DEFAULT_SEED = 0x5eed202d

/** Returns an altered copy; the input is not modified. */
export function alterDemo(input, startSeed = DEFAULT_SEED) {
const data = structuredClone(input)
// mulberry32: small seeded PRNG, so the output is reproducible
let seed = startSeed
function rand() {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const jitter = (share) => 1 + (rand() * 2 - 1) * share // e.g. 0.1 → ×0.9…1.1
const r0 = (n) => Math.round(n)
const r1 = (n) => Math.round(n * 10) / 10
const r2 = (n) => Math.round(n * 100) / 100
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
const map = (v, f) => (v == null ? v : f(v))

const hr = (v) => r0((v - 40) * 0.95 + 44) // 198 → 194, 51 → 54
const PACE = 1.04
const HRV = 1.12

// Heart-rate zones and max
if (data.hrZones) {
  data.hrZones.floors = data.hrZones.floors.map(hr)
  data.hrZones.max = hr(data.hrZones.max)
  data.hrZones.lactateThreshold = map(data.hrZones.lactateThreshold, hr)
}

// Same time of day after the shift: morning < 12, midday 12–16, evening 17+
const slotOf = (h) => (h < 12 ? 0 : h < 17 ? 1 : 2)
for (const a of data.activities) {
  const shifted = a.startHour + Math.floor(rand() * 3) - 1
  if (slotOf(shifted) === slotOf(a.startHour) && shifted >= 5 && shifted <= 22) a.startHour = shifted

  const dist = jitter(0.06)
  const time = a.distanceKm > 0 ? dist * PACE : jitter(0.08)
  a.distanceKm = r2(a.distanceKm * dist)
  a.durationMin = r1(a.durationMin * time)
  a.movingMin = map(a.movingMin, (v) => r1(v * time))
  a.avgPaceSecPerKm = map(a.avgPaceSecPerKm, (v) => r0(v * PACE))
  a.avgGradeAdjustedPaceSecPerKm = map(a.avgGradeAdjustedPaceSecPerKm, (v) => r0(v * PACE))
  a.hrZoneMin = a.hrZoneMin.map((v) => r1(v * time))
  a.moderateIntensityMin = r0(a.moderateIntensityMin * time)
  a.vigorousIntensityMin = r0(a.vigorousIntensityMin * time)
  a.avgHr = map(a.avgHr, hr)
  a.maxHr = map(a.maxHr, hr)
  a.elevationGainM = map(a.elevationGainM, (v) => r0(v * jitter(0.15)))
  a.avgCadenceSpm = map(a.avgCadenceSpm, (v) => r0(v * jitter(0.03)))
  a.avgPowerW = map(a.avgPowerW, (v) => r0(v * jitter(0.06)))
  a.avgStrideCm = map(a.avgStrideCm, (v) => r1(v * jitter(0.04)))
  a.avgGroundContactMs = map(a.avgGroundContactMs, (v) => r0(v * jitter(0.04)))
  a.avgVerticalOscillationCm = map(a.avgVerticalOscillationCm, (v) => r1(v * jitter(0.05)))
  a.trainingLoad = map(a.trainingLoad, (v) => r0(v * jitter(0.08)))
  a.calories = map(a.calories, (v) => r0(v * time * jitter(0.08)))
  a.bodyBatteryChange = map(a.bodyBatteryChange, (v) => r0(v * jitter(0.2)))
}

for (const d of data.daily) {
  d.steps = map(d.steps, (v) => r0(v * jitter(0.12)))
  d.stepGoal = map(d.stepGoal, (v) => r0(v * jitter(0.08)))
  d.restingHr = map(d.restingHr, hr)
  d.minHr = map(d.minHr, hr)
  d.maxHr = map(d.maxHr, hr)
  d.stressAvg = map(d.stressAvg, (v) => clamp(r0(v * jitter(0.1)), 0, 100))
  d.bodyBatteryMin = map(d.bodyBatteryMin, (v) => clamp(r0(v + (rand() * 10 - 5)), 0, 100))
  d.bodyBatteryMax = map(d.bodyBatteryMax, (v) => clamp(r0(v + (rand() * 10 - 5)), 0, 100))
  if (d.bodyBatteryMin != null && d.bodyBatteryMax != null && d.bodyBatteryMin > d.bodyBatteryMax) d.bodyBatteryMin = d.bodyBatteryMax
  d.bodyBatteryCharged = map(d.bodyBatteryCharged, (v) => r0(v * jitter(0.1)))
  d.bodyBatteryDrained = map(d.bodyBatteryDrained, (v) => r0(v * jitter(0.1)))
  d.intensityMinModerate = map(d.intensityMinModerate, (v) => r0(v * jitter(0.15)))
  d.intensityMinVigorous = map(d.intensityMinVigorous, (v) => r0(v * jitter(0.15)))
  d.respirationAvg = map(d.respirationAvg, (v) => r0(v + (rand() < 0.5 ? -1 : 1)))
  d.caloriesActive = map(d.caloriesActive, (v) => r0(v * jitter(0.15)))
}

for (const s of data.sleep) {
  const factor = jitter(0.05) // about ±25 min on 8 h, stages follow
  s.deepMin = r0(s.deepMin * factor)
  s.lightMin = r0(s.lightMin * factor)
  s.remMin = r0(s.remMin * factor)
  s.awakeMin = r0(s.awakeMin * jitter(0.2))
  s.totalMin = s.deepMin + s.lightMin + s.remMin
  s.score = map(s.score, (v) => clamp(r0(v + (rand() * 8 - 4)), 0, 100))
  s.needMin = map(s.needMin, (v) => r0(v * jitter(0.04)))
  s.avgHr = map(s.avgHr, hr)
  s.avgStress = map(s.avgStress, (v) => r0(v * jitter(0.1)))
  s.avgRespiration = map(s.avgRespiration, (v) => r0(v + (rand() < 0.5 ? -1 : 1)))
}

for (const h of data.hrv) {
  for (const k of ['lastNightAvg', 'lastNight5MinHigh', 'weeklyAvg', 'baselineLow', 'baselineHigh']) h[k] = map(h[k], (v) => r0(v * HRV))
}

for (const v of data.vo2max) v.value = r1(v.value - 2.3 + (rand() * 0.4 - 0.2))

data.note = `${data.note} ${MARK} (scripts/demo-alter.mjs).`
return data
}

// CLI: alter src/data/demo.json in place, once
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const data = JSON.parse(readFileSync(FILE, 'utf8'))
  if (data.note?.includes(MARK)) {
    console.error('demo.json is already altered; run scripts/garmin-anonymise.mjs first to regenerate it.')
    process.exit(1)
  }
  writeFileSync(FILE, JSON.stringify(alterDemo(data), null, 2) + '\n')
  console.log('Altered', FILE)
}
