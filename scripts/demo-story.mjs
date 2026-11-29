// Shape the demo's "today" so it shows what the app does, whatever weekday a visitor opens it.
//
//   node scripts/demo-story.mjs          # after scripts/demo-alter.mjs; rewrites src/data/demo.json once
//
// The demo is re-dated so day 0 is always the visitor's today, and plans use calendar weeks, so the plan
// depends on the real weekday. The altered data ended on a poor-recovery day (HRV below baseline and resting
// HR up), which left the AI only "rest" for every check-in, and on Sundays a 9.9 km run from six days earlier
// filled the week. Three small, documented edits:
// 1. Last night's HRV (day 0) sits inside the personal baseline.
// 2. This morning's resting HR (day 0) matches the 28-day average.
// 3. The run on day -6 moves to day -7: it then counts in the previous calendar week on every weekday
//    (before, only a Sunday visitor saw it in the current week, leaving under 4 km).
// Effect, checked for all 7 weekdays: no recovery warnings today, a 7-14.5 km planned run, and check-ins that
// change the answer (Great keeps it, Tired shortens it, Sore halves it or rests).

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const FILE = fileURLToPath(new URL('../src/data/demo.json', import.meta.url))
const MARK = 'Today shaped for the demo'

const data = JSON.parse(readFileSync(FILE, 'utf8'))
if (!data.note?.includes('Values altered')) {
  console.error('Run scripts/demo-alter.mjs first.')
  process.exit(1)
}
if (data.note.includes(MARK)) {
  console.error('demo.json already has the demo story; regenerate it first.')
  process.exit(1)
}

const hrv = data.hrv.find((r) => r.day === 0)
const mid = Math.round((hrv.baselineLow + hrv.baselineHigh) / 2) - 3 // inside the band, a little under the middle
hrv.lastNightAvg = mid
hrv.status = 'BALANCED'

const avg28 = data.daily.filter((d) => d.day > -28 && d.restingHr != null).map((d) => d.restingHr)
const today = data.daily.find((d) => d.day === 0)
today.restingHr = Math.round(avg28.reduce((s, x) => s + x, 0) / avg28.length)

for (const a of data.activities) if (a.day === -6) a.day = -7

data.note = `${data.note} ${MARK} (scripts/demo-story.mjs).`
writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n')
console.log(`HRV today ${hrv.lastNightAvg} ms (baseline ${hrv.baselineLow}-${hrv.baselineHigh}), resting HR ${today.restingHr} bpm, day -6 run moved to day -7.`)
