/**
 * Convert raw Garmin Connect Personal API responses into Pocket Pacer's training-data format,
 * anonymised. Used by the browser import (Connect page) and by scripts/garmin-anonymise.mjs.
 *
 * Only an explicit allowlist of fields is copied; everything else (names, IDs, GPS, place names,
 * device IDs, timestamps, weight, BMI, age, profile, food, menstrual data) is dropped. Dates become
 * day offsets relative to the export's last day (0 = that day, -1 = the day before).
 * See docs/garmin-data.md for the endpoints and what is removed.
 */

/* eslint-disable @typescript-eslint/no-explicit-any -- raw API responses are untyped by nature */
type Raw = Record<string, any>

export interface GarminRaw {
  /** First and last day of the export, YYYY-MM-DD */
  start: string
  end: string
  activities: Raw[]
  /** Per-activity details and planned workouts, keyed by activity ID (optional: the import skips them) */
  details?: Record<string, Raw>
  /** Range endpoints return chunks (one per request) */
  dailySummaries: Raw[]
  sleepSummaries: Raw[]
  hrvSummaries: Raw[]
  vo2max: Raw[]
  heartRateZones: Raw[]
}

export interface ConvertOptions {
  /**
   * true for imports: store the export's last day as `anchorDate`, so the app shows the data at its
   * real age. false for the bundled demo, whose last day always shows as today.
   */
  anchored: boolean
}

const DAY = 86_400_000
const r1 = (n: number | null | undefined) => (n == null ? null : Math.round(n * 10) / 10)
const r2 = (n: number | null | undefined) => (n == null ? null : Math.round(n * 100) / 100)
const int = (n: number | null | undefined) => (n == null ? null : Math.round(n))
const flat = (chunks: Raw[], key: string): Raw[] => chunks.flatMap((c) => c?.[key] ?? [])

// Activity names look like "<Place> - Easy Run" or "<Place> Running": keep only the workout part,
// never the place.
const WORKOUT_NAMES = ['Easy Run', 'Progression Run', 'Stride Repeats', 'Benchmark Run', 'Long Run',
  'Tempo Run', 'Interval Run', 'Recovery Run', 'Threshold Run', 'Hill Repeats', 'Base Run']
function workoutName(name: string | undefined, typeKey: string): string {
  const hit = WORKOUT_NAMES.find((w) => name?.includes(w))
  if (hit) return hit
  return ({ running: 'Run', walking: 'Walk', strength_training: 'Strength' } as Record<string, string>)[typeKey] ?? 'Activity'
}

export function convertGarmin(raw: GarminRaw, { anchored }: ConvertOptions) {
  const anchor = Date.parse(raw.end + 'T00:00:00Z')
  /** "2026-11-19" or "2026-11-19 21:26:50" -> -2 */
  const offset = (date: string) => Math.round((Date.parse(date.slice(0, 10) + 'T00:00:00Z') - anchor) / DAY)
  const details = raw.details ?? {}

  // --- Activities ---------------------------------------------------------------
  const activities = raw.activities
    .map((a) => {
      const d = details[a.activityId] ?? {}
      const s = d.activity?.summaryDTO ?? {}
      const planned = Array.isArray(d.workouts) ? d.workouts[0] : null
      const km = a.distance ? a.distance / 1000 : 0
      return {
        day: offset(a.startTimeLocal),
        startHour: Number(a.startTimeLocal.slice(11, 13)),
        type: a.activityType.typeKey as string,
        name: workoutName(a.activityName, a.activityType.typeKey),
        distanceKm: r2(km)!,
        durationMin: r1(a.duration / 60)!,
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
        trainingEffectLabel: (a.trainingEffectLabel ?? null) as string | null,
        trainingLoad: int(a.activityTrainingLoad),
        hrZoneMin: [1, 2, 3, 4, 5].map((z) => r1((a[`hrTimeInZone_${z}`] ?? 0) / 60)!),
        moderateIntensityMin: (a.moderateIntensityMinutes ?? 0) as number,
        vigorousIntensityMin: (a.vigorousIntensityMinutes ?? 0) as number,
        bodyBatteryChange: (a.differenceBodyBattery ?? null) as number | null,
        calories: int(a.calories),
        // Self-reported after the run (Garmin: feel 0-100, RPE 10-100), when given
        feel: (s.directWorkoutFeel ?? null) as number | null,
        rpe: (s.directWorkoutRpe ?? null) as number | null,
        planned: planned
          ? {
              name: planned.workoutName as string,
              // Repeat steps (durationType REPEAT_UNTIL_STEPS_CMPLT) have no intensity: durationValue is
              // the step index to jump back to and targetValue the number of repeats.
              steps: ((planned.steps ?? []) as Raw[]).map((st) => ({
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

  // --- Daily wellness -------------------------------------------------------------
  const daily = flat(raw.dailySummaries, 'data').map((d) => ({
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

  // --- Sleep ----------------------------------------------------------------------
  const sleep = raw.sleepSummaries
    .filter((s) => s?.calendarDate && s.sleepTimeSeconds)
    .map((s) => ({
      day: offset(s.calendarDate),
      totalMin: int(s.sleepTimeSeconds / 60)!,
      deepMin: int((s.deepSleepSeconds ?? 0) / 60)!,
      lightMin: int((s.lightSleepSeconds ?? 0) / 60)!,
      remMin: int((s.remSleepSeconds ?? 0) / 60)!,
      awakeMin: int((s.awakeSleepSeconds ?? 0) / 60)!,
      awakeCount: s.awakeCount ?? null,
      score: s.sleepScores?.overall?.value ?? null,
      quality: s.sleepScores?.overall?.qualifierKey ?? null,
      avgHr: s.avgHeartRate ?? null,
      avgStress: s.avgSleepStress ?? null,
      avgRespiration: s.averageRespirationValue ?? null,
      needMin: s.sleepNeed?.actual ?? null,
      feedback: s.sleepScoreFeedback ?? null,
    }))

  // --- HRV ------------------------------------------------------------------------
  const hrv = flat(raw.hrvSummaries, 'hrvSummaries').map((h) => ({
    day: offset(h.calendarDate),
    lastNightAvg: h.lastNightAvg ?? null,
    lastNight5MinHigh: h.lastNight5MinHigh ?? null,
    weeklyAvg: h.weeklyAvg ?? null,
    baselineLow: h.baseline?.balancedLow ?? null,
    baselineHigh: h.baseline?.balancedUpper ?? null,
    status: h.status ?? null,
  }))

  // --- VO2max ---------------------------------------------------------------------
  const vo2max = raw.vo2max
    .filter((v) => v?.generic?.calendarDate)
    .map((v) => ({ day: offset(v.generic.calendarDate), value: v.generic.vo2MaxPreciseValue as number }))

  // --- Heart-rate zones (training settings, not identifying) -----------------------
  const z = raw.heartRateZones[0]
  const hrZones = z
    ? {
        method: z.trainingMethod as string,
        floors: [z.zone1Floor, z.zone2Floor, z.zone3Floor, z.zone4Floor, z.zone5Floor] as number[],
        max: z.maxHeartRateUsed as number,
        lactateThreshold: (z.lactateThresholdHeartRateUsed ?? null) as number | null,
      }
    : null

  const byDay = <T extends { day: number }>(rows: T[]) => rows.sort((a, b) => a.day - b.day)
  return {
    version: 1 as const,
    ...(anchored ? { anchorDate: raw.end } : {}),
    note: 'Anonymised sample data from a Garmin watch. "day" is relative to today (0 = today, -1 = yesterday).',
    range: { fromDay: offset(raw.start), toDay: 0 },
    units: { distance: 'km', pace: 'sec/km', duration: 'min' },
    hrZones,
    activities,
    daily: byDay(daily),
    sleep: byDay(sleep),
    hrv: byDay(hrv),
    vo2max: byDay(vo2max),
  }
}
