// Local dev script: pull your own data from the Garmin Connect Personal API (read-only)
// into garmin-raw/ (gitignored, contains personal data). Never shipped, never committed.
//
// Usage: node --env-file=.env.garmin.local scripts/garmin-export.mjs [days=84]
// .env.garmin.local must contain GARMIN_API_KEY=... (gitignored).

import { mkdir, readFile, writeFile } from 'node:fs/promises'

const BASE = 'https://personal.connectapi.garmin.com'
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token'
const TOKEN_CACHE = 'scripts/.garmin-token.json'
const OUT = 'garmin-raw'
const DAYS = Number(process.argv[2] ?? 84) // range-based endpoints
const PER_DAY_DAYS = 28 // endpoints that take one date per call
const CHUNK_DAYS = 28 // sleep ranges are capped at 31 days per request

const key = process.env.GARMIN_API_KEY
if (!key) throw new Error('GARMIN_API_KEY missing: run with --env-file=.env.garmin.local')

const iso = (d) => d.toISOString().slice(0, 10)
const addDays = (d, n) => new Date(d.getTime() + n * 86_400_000)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function getToken() {
  try {
    const cached = JSON.parse(await readFile(TOKEN_CACHE, 'utf8'))
    if (cached.expiresAt - Date.now() > 3_600_000) return cached.token
  } catch {
    /* no cache yet */
  }
  const res = await fetch(BASE + TOKEN_PATH, {
    method: 'POST',
    headers: { Accept: '*/*', Authorization: `ApiKey ${key}` },
  })
  if (!res.ok) throw new Error(`Token exchange failed: HTTP ${res.status} ${await res.text()}`)
  const token = (await res.text()).trim()
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
  await writeFile(TOKEN_CACHE, JSON.stringify({ token, expiresAt: payload.exp * 1000 }))
  return token
}

const token = await getToken()
const errors = {}
let calls = 0

async function get(path) {
  calls++
  await sleep(150)
  const res = await fetch(BASE + path, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  })
  if (res.status === 429) {
    // Rate limit: ~100 calls per window; the body says how long to wait.
    const body = await res.json().catch(() => ({}))
    const wait = (body.retryInSeconds ?? 30) + 1
    console.log(`     rate limited, waiting ${wait}s`)
    await sleep(wait * 1000)
    calls--
    return get(path)
  }
  if (res.status === 204) return null
  const text = await res.text()
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`)
  return text ? JSON.parse(text) : null
}

async function save(name, fn) {
  try {
    const data = await fn()
    await writeFile(`${OUT}/${name}.json`, JSON.stringify(data, null, 2))
    console.log(`ok   ${name}`)
  } catch (e) {
    errors[name] = e.message
    console.log(`fail ${name}: ${e.message}`)
  }
}

const today = new Date()
const end = iso(today)
const start = iso(addDays(today, -(DAYS - 1)))

/** Split [start, end] into chunks and concatenate array results. */
async function ranged(pathFor) {
  const out = []
  for (let s = addDays(today, -(DAYS - 1)); s <= today; s = addDays(s, CHUNK_DAYS)) {
    const e = addDays(s, CHUNK_DAYS - 1) > today ? today : addDays(s, CHUNK_DAYS - 1)
    const data = await get(pathFor(iso(s), iso(e)))
    out.push(...(Array.isArray(data) ? data : [data]))
  }
  return out
}

/** One call per day for the last PER_DAY_DAYS days, keyed by date. */
async function perDay(pathFor) {
  const out = {}
  for (let i = PER_DAY_DAYS - 1; i >= 0; i--) {
    const d = iso(addDays(today, -i))
    try {
      out[d] = await get(pathFor(d))
    } catch (e) {
      out[d] = { error: e.message }
    }
  }
  return out
}

await mkdir(OUT, { recursive: true })
console.log(`Exporting ${start} .. ${end} (per-day endpoints: last ${PER_DAY_DAYS} days)`)

// Profile / static
await save('user-profile-settings', () => get('/userprofile-service/userprofile/settings'))
await save('heart-rate-zones', () => get('/biometric-service/heartRateZones/v2'))
await save('activity-types', () => get('/activity-service/activity/activityTypes/simple'))
await save('fitness-age', () => get(`/fitnessage-service/fitnessage/v2/${end}`))

// Activities: list, then details + workouts for each
let activities = []
await save('activities', async () => {
  for (let s = 0; ; s += 100) {
    const page = await get(`/activitylist-service/activities/search/activities?start=${s}&limit=100&startDate=${start}&endDate=${end}`)
    if (!Array.isArray(page) || page.length === 0) break
    activities.push(...page)
    if (page.length < 100) break
  }
  return activities
})
await save('activity-details', async () => {
  const out = {}
  for (const a of activities) {
    try {
      out[a.activityId] = {
        activity: await get(`/activity-service/activity/${a.activityId}`),
        workouts: await get(`/activity-service/activity/${a.activityId}/workouts`).catch((e) => ({ error: e.message })),
      }
    } catch (e) {
      out[a.activityId] = { error: e.message }
    }
  }
  return out
})

// Range endpoints
await save('daily-summaries', () => ranged((s, e) => `/usersummary-service/v2/dailysummaries?startDate=${s}&endDate=${e}`))
await save('sleep-summaries', () => ranged((s, e) => `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${s}&endDate=${e}`))
await save('hrv-summaries', () => ranged((s, e) => `/hrv-service/hrv/daily/${s}/${e}`))
await save('body-battery', () => ranged((s, e) => `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${s}&endDate=${e}`))
await save('stress', () => ranged((s, e) => `/usersummary-service/stats/stress/daily/${s}/${e}`))
await save('steps', () => ranged((s, e) => `/usersummary-service/stats/steps/daily/${s}/${e}`))
await save('hydration', () => ranged((s, e) => `/usersummary-service/stats/hydration/daily/${s}/${e}`))
await save('vo2max', () => ranged((s, e) => `/metrics-service/metrics/maxmet/daily/${s}/${e}`))
await save('weight', () => ranged((s, e) => `/weight-service/weight/range/${s}/${e}?includeAll=true`))
await save('weight-goals', () => ranged((s, e) => `/goal-service/goal/user/effective/weightgoal/${s}/${e}`))
await save('wellness-activity-summaries', () => ranged((s, e) => `/wellnessactivity-service/activity/summary/range/${s}/${e}`))

// Per-day endpoints
await save('sleep-daily', () => perDay((d) => `/sleep-service/sleep/dailySleep?date=${d}`))
await save('hrv-daily', () => perDay((d) => `/hrv-service/hrv/${d}`))
await save('heart-rate-daily', () => perDay((d) => `/wellness-service/wellness/dailyHeartRate?date=${d}`))
await save('spo2-daily', () => perDay((d) => `/wellness-service/wellness/daily/spo2acclimation/${d}`))
await save('food-logs-daily', () => perDay((d) => `/nutrition-service/food/logs/${d}`))
await save('menstrual-cycle-summary', () => get(`/periodichealth-service/menstrualcycle/summary/${end}`))

// FIT file downloads are skipped on purpose: they contain full GPS tracks.

await writeFile(`${OUT}/_export-meta.json`, JSON.stringify({ start, end, perDayDays: PER_DAY_DAYS, calls, errors }, null, 2))
console.log(`Done: ${calls} calls, ${Object.keys(errors).length} failed endpoint(s). Output in ${OUT}/`)
