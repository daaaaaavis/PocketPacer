// Turn the raw Garmin export (garmin-raw/, gitignored) into anonymised demo data
// (src/data/demo.json, committed). The conversion itself lives in src/data/garminConvert.ts,
// shared with the in-app Garmin import, so both use the same allowlist.
//
// Usage: node --experimental-strip-types scripts/garmin-anonymise.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { convertGarmin } from '../src/data/garminConvert.ts'

const RAW = 'garmin-raw'
const OUT = 'src/data/demo.json'
const raw = (name) => JSON.parse(readFileSync(`${RAW}/${name}.json`, 'utf8'))

const meta = raw('_export-meta')
// The demo is not anchored: its last day always shows as today
const demo = convertGarmin(
  {
    start: meta.start,
    end: meta.end,
    activities: raw('activities'),
    details: raw('activity-details'),
    dailySummaries: raw('daily-summaries'),
    sleepSummaries: raw('sleep-summaries'),
    hrvSummaries: raw('hrv-summaries'),
    vo2max: raw('vo2max'),
    heartRateZones: raw('heart-rate-zones'),
  },
  { anchored: false },
)

mkdirSync('src/data', { recursive: true })
writeFileSync(OUT, JSON.stringify(demo, null, 2) + '\n')
console.log(
  `Wrote ${OUT}: ${demo.activities.length} activities, ${demo.daily.length} days, ${demo.sleep.length} nights, ` +
    `${demo.hrv.length} HRV, ${demo.vo2max.length} VO2max`,
)
