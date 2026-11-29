# Garmin data reference

What the Garmin Connect Personal API gives us, what ends up in the demo data, and what we strip out.
The demo comes from one 84-day export (one watch with running dynamics and running power). It is
anonymised and then its values are altered, so it no longer shows the donor's real health data.

## Pipeline

```
Garmin Personal API ──► scripts/garmin-export.mjs ──► garmin-raw/*.json      (gitignored, full personal data)
                                                          │
                        scripts/garmin-anonymise.mjs ◄────┘
                                  │
                                  ▼
                         scripts/demo-alter.mjs              (shifts, scales and jitters the health values)
                                  │
                                  ▼
                         scripts/demo-story.mjs              (shapes "today": normal recovery, room in the week)
                                  │
                                  ▼
                         src/data/demo.json                 (committed, anonymised + altered, used by the app)
```

Refresh:

```sh
node --env-file=.env.garmin.local scripts/garmin-export.mjs [days=84]
node --experimental-strip-types scripts/garmin-anonymise.mjs
node scripts/demo-alter.mjs
node scripts/demo-story.mjs
```

`demo-story.mjs` makes the demo useful on any weekday (day 0 is always the visitor's today and plans use
calendar weeks): last night's HRV inside the baseline, this morning's resting HR at the 28-day average, and
the run on day -6 moved to day -7 so it never fills a Sunday's week. Checked for all 7 weekdays: no
recovery warnings today and a 7–14.5 km planned run, so the check-in changes the AI's answer.

`demo-alter.mjs` is deterministic (fixed seed) and refuses to run twice on the same file. Heart rate uses
one consistent transform (zones still fit), HRV is scaled together with its baseline, runs get ±6 %
distance and 4 % slower pace, workout start hours move by up to an hour within the same time of day, and
sleep, steps, stress, Body Battery and calories get small random changes. The seed was chosen so the
app's day-by-day plans and recovery verdicts match the unaltered data. Imports in the app are never altered.

`.env.garmin.local` holds `GARMIN_API_KEY=...` (gitignored). Each developer uses their own key.

## API basics

- Base URL: `https://personal.connectapi.garmin.com`. All data endpoints are `GET` (read-only).
- **Token:** `POST /personalapitoken-service/personal-api/personal-api-key/token` with header
  `Authorization: ApiKey <key>`. The response body is the raw JWT (plain text, not JSON). It is valid
  for 24 h with no refresh; the expiry is the JWT `exp` claim. Cached in `scripts/.garmin-token.json` (gitignored).
- **Data calls:** `Authorization: Bearer <token>`, `Accept: application/json`.
- **Rate limit:** about 100 calls per window. A 429 response body looks like
  `{"count":101,"limit":100,"retryInSeconds":17}`; the export script waits and retries.
- Dates are `YYYY-MM-DD`, inclusive. Sleep ranges are capped at 31 days per request; the script uses 28-day chunks.
- Paths come from Garmin's official Python client
  ([garmin/connect-personal-api-python](https://github.com/garmin/connect-personal-api-python)).
- **Not available:** upcoming/scheduled workouts or the training calendar, training readiness, training
  status, and laps (only in FIT files). We don't need upcoming workouts: Pocket Pacer plans its own sessions.

## Endpoints and what they return

| Raw file | Endpoint | Content (our account) | In demo? |
|---|---|---|---|
| `activities` | `/activitylist-service/activities/search/activities?start&limit&startDate&endDate` | 34 activities, ~100 fields each: distance, pace, HR, cadence, power, running dynamics, training effect/load, HR/power zone time, splits, temperature, **GPS start/end, place name, owner name/ID** | Yes, filtered |
| `activity-details` | `/activity-service/activity/{id}` + `/{id}/workouts` | Summary incl. self-reported feel/RPE, stamina; **planned Garmin Coach workout steps** (30 of 34) | Feel/RPE, workout steps |
| `daily-summaries` | `/usersummary-service/v2/dailysummaries?startDate&endDate` | Steps, floors, calories, HR min/max/resting, stress breakdown, Body Battery, intensity minutes, respiration | Yes, filtered |
| `sleep-summaries` | `/sleep-service/sleep/dailySleepSummariesByDate?startDate&endDate` | Per night: stages, score and sub-scores, sleep need, HR, stress, respiration, feedback codes | Yes, filtered |
| `sleep-daily` | `/sleep-service/sleep/dailySleep?date` | Same as above, one day per call | No (duplicate) |
| `hrv-summaries` | `/hrv-service/hrv/daily/{start}/{end}` | Last-night avg, 5-min high, weekly avg, baseline range, status | Yes |
| `hrv-daily` | `/hrv-service/hrv/{date}` | Summary + ~110 readings per night | No (time series) |
| `heart-rate-daily` | `/wellness-service/wellness/dailyHeartRate?date` | Resting/min/max, 7-day resting avg, ~500 samples per day | No (time series) |
| `body-battery` | `/wellness-service/wellness/bodyBattery/reports/daily?startDate&endDate` | Charged/drained, value series, sleep/activity events, feedback | No (daily summaries cover it) |
| `stress` | `/usersummary-service/stats/stress/daily/{start}/{end}` | Overall level, rest/low/medium/high durations | No (daily summaries cover it) |
| `steps` | `/usersummary-service/stats/steps/daily/{start}/{end}` | Steps, distance, goal | No (daily summaries cover it) |
| `vo2max` | `/metrics-service/metrics/maxmet/daily/{start}/{end}` | Running VO2max (29 readings) | Yes |
| `heart-rate-zones` | `/biometric-service/heartRateZones/v2` | Zone floors, max HR, lactate threshold, method | Yes |
| `fitness-age` | `/fitnessage-service/fitnessage/v2/{date}` | **Chronological age, BMI**, fitness age, components | No |
| `weight` | `/weight-service/weight/range/{start}/{end}?includeAll=true` | **Body weight** entries | No |
| `weight-goals` | `/goal-service/goal/user/effective/weightgoal/{start}/{end}` | Empty | No |
| `spo2-daily` | `/wellness-service/wellness/daily/spo2acclimation/{date}` | Mostly empty (SpO2 tracking off) | No |
| `food-logs-daily` | `/nutrition-service/food/logs/{date}` | Empty | No |
| `hydration` | `/usersummary-service/stats/hydration/daily/{start}/{end}` | Empty | No |
| `wellness-activity-summaries` | `/wellnessactivity-service/activity/summary/range/{start}/{end}` | Empty | No |
| `menstrual-cycle-summary` | `/periodichealth-service/menstrualcycle/summary/{date}` | Empty | Never |
| `user-profile-settings` | `/userprofile-service/userprofile/settings` | **Display name ID, time zone**, units, formats | No |
| `activity-types` | `/activity-service/activity/activityTypes/simple` | 155 activity type keys | No |
| — | `/download-service/files/activity/{id}` | FIT file (ZIP) with **full GPS track** | Not downloaded |

## `src/data/demo.json` format

All dates are replaced by `day`, an offset from the export day (`0` = today, `-1` = yesterday), so the app
can map the demo onto the current date. Units: km, sec/km, minutes.

```jsonc
{
  "version": 1,
  "range": { "fromDay": -83, "toDay": 0 },
  "hrZones": { "method": "HR_MAX", "floors": [102, 119, 138, 156, 175], "max": 194, "lactateThreshold": 173 },
  "activities": [{
    "day": -2, "startHour": 20, "type": "running", "name": "Easy Run",
    "distanceKm": 8.93, "durationMin": 52.7, "movingMin": 52.7,
    "avgPaceSecPerKm": 354, "avgGradeAdjustedPaceSecPerKm": 355, "elevationGainM": 19,
    "avgHr": 159, "maxHr": 180, "avgCadenceSpm": 173, "avgPowerW": 376,
    "avgStrideCm": 107.5, "avgGroundContactMs": 262, "avgVerticalOscillationCm": 8.6,
    "aerobicTrainingEffect": 3.9, "anaerobicTrainingEffect": 0, "trainingEffectLabel": "TEMPO",
    "trainingLoad": 158, "hrZoneMin": [0.9, 2, 5.9, 43.2, 0.5],
    "moderateIntensityMin": 0, "vigorousIntensityMin": 52, "bodyBatteryChange": -7, "calories": 826,
    "feel": 50, "rpe": 30,                       // self-reported, null if not given
    "planned": { "name": "Easy Run", "steps": [{ "intensity": "WARMUP", "durationType": "TIME",
      "durationValue": 300, "targetType": "OPEN", "targetLow": null, "targetHigh": null,
      "notes": "Walk or jog lightly." }] }      // null if no Coach workout
  }],
  "daily": [{ "day": -83, "steps": 7056, "stepGoal": 6252, "restingHr": 54, "minHr": 52, "maxHr": 109,
    "stressAvg": 31, "stressQualifier": "balanced", "bodyBatteryMin": 9, "bodyBatteryMax": 70,
    "bodyBatteryCharged": 60, "bodyBatteryDrained": 52, "intensityMinModerate": 0,
    "intensityMinVigorous": 0, "respirationAvg": 14, "caloriesActive": 223 }],
  "sleep": [{ "day": -83, "totalMin": 572, "deepMin": 55, "lightMin": 391, "remMin": 126, "awakeMin": 0,
    "awakeCount": 0, "score": 79, "quality": "FAIR", "avgHr": 61, "avgStress": 23,
    "avgRespiration": 14, "needMin": 455, "feedback": "NEGATIVE_LONG_BUT_NOT_RESTORATIVE" }],
  "hrv": [{ "day": -83, "lastNightAvg": 67, "lastNight5MinHigh": 119, "weeklyAvg": 60,
    "baselineLow": 58, "baselineHigh": 93, "status": "BALANCED" }],
  "vo2max": [{ "day": -77, "value": 41.6 }]
}
```

Contents of the export: 34 activities (31 runs, 1 walk, 2 strength), 84 days of wellness
data, 83 nights of sleep, 84 HRV days, 29 VO2max readings. Workout names seen: Easy Run, Progression Run,
Stride Repeats, Benchmark Run.

## Privacy: what we remove

The anonymiser copies only an explicit allowlist of fields, so new fields Garmin adds stay out by default.

| Removed | Why |
|---|---|
| Full name, user/profile ID, display-name UUID, profile image URLs | Direct identifiers |
| Activity IDs/UUIDs, sleep/weight record IDs, watch device ID | Can be linked back to the account |
| GPS start/end coordinates, place names (also stripped from activity names), time zone, altitude | Reveal home and running routes |
| Real dates and timestamps (only the start hour is kept) | Daily routine; replaced by relative `day` |
| Weight, BMI, age, fitness age, profile settings | Sensitive and not needed to adjust a run |
| Food, hydration, menstrual data | Sensitive; not used |
| Raw HR/HRV/SpO2/Body Battery time series, FIT files | Not needed, large, FIT contains GPS tracks |
| Real health values (demo only, `scripts/demo-alter.mjs`) | HR, HRV, VO2 max, sleep, steps and start hours are personal |

After every refresh, check the output before committing:

```sh
rg -n -i '<your name>|<your user id>|latitude|longitude|http|uuid|20[0-9]{2}-[0-9]{2}-' src/data/demo.json
```
