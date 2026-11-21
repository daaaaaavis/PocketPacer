// Turn the raw Garmin export (garmin-raw/, gitignored) into anonymised demo data
// (src/data/demo.json, committed). Only an explicit allowlist of fields is copied;
// everything else (names, IDs, GPS, locations, device IDs, timestamps, weight,
// BMI, age, profile, food, menstrual data) is dropped.
//
// Dates become day offsets relative to the export day (0 = export day, -1 = the day
// before), so the app can map the demo onto "today" and it never looks stale.
//
// Usage: node scripts/garmin-anonymise.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const RAW = 'garmin-raw'
const OUT = 'src/data/demo.json'
const raw = (name) => JSON.parse(readFileSync(`${RAW}/${name}.json`, 'utf8'))

const meta = raw('_export-meta')
const DAY = 86_400_000
const anchor = Date.parse(meta.end + 'T00:00:00Z')
/** "2026-11-19" or "2026-11-19 21:26:50" -> -2 */
const offset = (date) => Math.round((Date.parse(date.slice(0, 10) + 'T00:00:00Z') - anchor) / DAY)

const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10)
const r2 = (n) => (n == null ? null : Math.round(n * 100) / 100)
const int = (n) => (n == null ? null : Math.round(n))
const flat = (chunks, key) => chunks.flatMap((c) => c?.[key] ?? [])

// Activity names look like "<Place> - Easy Run" or "<Place> Running": keep only the
// workout part, never the place.
const WORKOUT_NAMES = ['Easy Run', 'Progression Run', 'Stride Repeats', 'Benchmark Run', 'Long Run',
  'Tempo Run', 'Interval Run', 'Recovery Run', 'Threshold Run', 'Hill Repeats', 'Base Run']
function workoutName(name, typeKey) {
  const hit = WORKOUT_NAMES.find((w) => name?.includes(w))
  if (hit) return hit
  return { running: 'Run', walking: 'Walk', strength_training: 'Strength' }[typeKey] ?? 'Activity'
}

// --- Activities -----------------------------------------------------------------
const details = raw('activity-details')
const activities = raw('activities')
  .map((a) => {
    const d = details[a.activityId] ?? {}
    const s = d.activity?.summaryDTO ?? {}
    const planned = Array.isArray(d.workouts) ? d.workouts[0] : null
    const km = a.distance ? a.distance / 1000 : 0
    return {
      day: offset(a.startTimeLocal),
      startHour: Number(a.startTimeLocal.slice(11, 13)),
      type: a.activityType.typeKey,
      name: workoutName(a.activityName, a.activityType.typeKey),
      distanceKm: r2(km),
      durationMin: r1(a.duration / 60),
      movingMin: r1(a.movingDuration / 60),
      avgPaceSecPerKm: km > 0.2 ? int(a.movingDuration / km) : null,
      avgGradeAdjustedPaceSecPerKm: a.avgGradeAdjustedSpeed ? int(1000 / a.avgGradeAdjustedSpeed) : null,
      elevationGainM: int(a.elevationGain),
      avgHr: int(a.averageHR),
      maxHr: int(a.maxHR),
      avgCadenceSpm: int(a.averageRunningCadenceInStepsPerMinute),
      avgPowerW: int(a.avgPower),
      avgStrideCm: r1(a.avgStrideLength),
      avgGroundContactMs: int(a.avgGroundContactTime),
      avgVerticalOscillationCm: r1(a.avgVerticalOscillation),
      aerobicTrainingEffect: r1(a.aerobicTrainingEffect),
      anaerobicTrainingEffect: r1(a.anaerobicTrainingEffect),
      trainingEffectLabel: a.trainingEffectLabel ?? null,
      trainingLoad: int(a.activityTrainingLoad),
      hrZoneMin: [1, 2, 3, 4, 5].map((z) => r1((a[`hrTimeInZone_${z}`] ?? 0) / 60)),
      moderateIntensityMin: a.moderateIntensityMinutes ?? 0,
      vigorousIntensityMin: a.vigorousIntensityMinutes ?? 0,
      bodyBatteryChange: a.differenceBodyBattery ?? null,
      calories: int(a.calories),
      // Self-reported after the run (Garmin: feel 0-100, RPE 10-100), when given
      feel: s.directWorkoutFeel ?? null,
      rpe: s.directWorkoutRpe ?? null,
      planned: planned
        ? {
            name: planned.workoutName,
            // Repeat steps (durationType REPEAT_UNTIL_STEPS_CMPLT) have no intensity: durationValue is
            // the step index to jump back to and targetValue the number of repeats.
            steps: (planned.steps ?? []).map((st) => ({
              intensity: st.intensity ?? null,
              repeatCount: st.durationType === 'REPEAT_UNTIL_STEPS_CMPLT' ? st.targetValue ?? null : null,
              durationType: st.durationType,
              durationValue: st.durationValue,
              targetType: st.targetType,
              targetLow: st.targetValueLow,
              targetHigh: st.targetValueHigh,
              notes: st.notes,
            })),
          }
        : null,
    }
  })
  .sort((x, y) => x.day - y.day || x.startHour - y.startHour)

// --- Daily wellness ---------------------------------------------------------------
const days = flat(raw('daily-summaries'), 'data').map((d) => ({
  day: offset(d.calendarDate),
  steps: d.movement?.steps?.value ?? null,
  stepGoal: d.movement?.steps?.goal ?? null,
  restingHr: d.heartRate?.restingValue ?? null,
  minHr: d.heartRate?.minValue ?? null,
  maxHr: d.heartRate?.maxValue ?? null,
  stressAvg: d.stress?.avgLevel ?? null,
  stressQualifier: d.stress?.qualifier ?? null,
  bodyBatteryMin: d.bodyBattery?.minValue ?? null,
  bodyBatteryMax: d.bodyBattery?.maxValue ?? null,
  bodyBatteryCharged: d.bodyBattery?.chargedValue ?? null,
  bodyBatteryDrained: d.bodyBattery?.drainedValue ?? null,
  intensityMinModerate: d.intensityMinutes?.moderate ?? null,
  intensityMinVigorous: d.intensityMinutes?.vigorous ?? null,
  respirationAvg: d.respiration?.avgValue ?? null,
  caloriesActive: d.calories?.burnedActive ?? null,
}))

// --- Sleep ------------------------------------------------------------------------
const sleep = raw('sleep-summaries')
  .filter((s) => s?.calendarDate && s.sleepTimeSeconds)
  .map((s) => ({
    day: offset(s.calendarDate),
    totalMin: int(s.sleepTimeSeconds / 60),
    deepMin: int((s.deepSleepSeconds ?? 0) / 60),
    lightMin: int((s.lightSleepSeconds ?? 0) / 60),
    remMin: int((s.remSleepSeconds ?? 0) / 60),
    awakeMin: int((s.awakeSleepSeconds ?? 0) / 60),
    awakeCount: s.awakeCount ?? null,
    score: s.sleepScores?.overall?.value ?? null,
    quality: s.sleepScores?.overall?.qualifierKey ?? null,
    avgHr: s.avgHeartRate ?? null,
    avgStress: s.avgSleepStress ?? null,
    avgRespiration: s.averageRespirationValue ?? null,
    needMin: s.sleepNeed?.actual ?? null,
    feedback: s.sleepScoreFeedback ?? null,
  }))

// --- HRV --------------------------------------------------------------------------
const hrv = flat(raw('hrv-summaries'), 'hrvSummaries').map((h) => ({
  day: offset(h.calendarDate),
  lastNightAvg: h.lastNightAvg ?? null,
  lastNight5MinHigh: h.lastNight5MinHigh ?? null,
  weeklyAvg: h.weeklyAvg ?? null,
  baselineLow: h.baseline?.balancedLow ?? null,
  baselineHigh: h.baseline?.balancedUpper ?? null,
  status: h.status ?? null,
}))

// --- VO2max -----------------------------------------------------------------------
const vo2max = raw('vo2max')
  .filter((v) => v?.generic?.calendarDate)
  .map((v) => ({ day: offset(v.generic.calendarDate), value: v.generic.vo2MaxPreciseValue }))

// --- Heart-rate zones (training settings, not identifying) -------------------------
const z = raw('heart-rate-zones')[0]
const hrZones = z
  ? { method: z.trainingMethod, floors: [z.zone1Floor, z.zone2Floor, z.zone3Floor, z.zone4Floor, z.zone5Floor],
      max: z.maxHeartRateUsed, lactateThreshold: z.lactateThresholdHeartRateUsed }
  : null

const demo = {
  version: 1,
  note: 'Anonymised sample data from a Garmin watch. "day" is relative to today (0 = today, -1 = yesterday).',
  range: { fromDay: offset(meta.start), toDay: 0 },
  units: { distance: 'km', pace: 'sec/km', duration: 'min' },
  hrZones,
  activities,
  daily: days.sort((a, b) => a.day - b.day),
  sleep: sleep.sort((a, b) => a.day - b.day),
  hrv: hrv.sort((a, b) => a.day - b.day),
  vo2max: vo2max.sort((a, b) => a.day - b.day),
}

mkdirSync('src/data', { recursive: true })
writeFileSync(OUT, JSON.stringify(demo, null, 2) + '\n')
console.log(
  `Wrote ${OUT}: ${activities.length} activities, ${demo.daily.length} days, ${demo.sleep.length} nights, ` +
    `${demo.hrv.length} HRV, ${demo.vo2max.length} VO2max`,
)
