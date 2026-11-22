import type { GarminRaw } from './garminConvert'

/**
 * Fetch the user's own data from the Garmin Connect Personal API, in the browser.
 *
 * Garmin blocks direct browser calls (CORS), so requests go through a relay at /api/garmin/...:
 * the Vite dev server locally (vite.config.ts), a Vercel function when hosted (milestone 8).
 * The API key is only passed in and used for the token exchange: never stored or logged.
 * About 15 calls for 12 weeks: per-activity details are skipped to stay under Garmin's limit of
 * ~100 calls per window. See docs/integrations-plan.md.
 */

export const GARMIN_RELAY = '/api/garmin'
const CHUNK_DAYS = 28 // sleep ranges are capped at 31 days per request

export type GarminErrorKind = 'bad-key' | 'no-relay' | 'rate-limit' | 'network' | 'unexpected'

export class GarminError extends Error {
  readonly kind: GarminErrorKind
  constructor(message: string, kind: GarminErrorKind) {
    super(message)
    this.kind = kind
  }
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Both relays (Vite dev server, Vercel function) set this header on every response */
export const RELAY_HEADER = 'x-pocketpacer-relay'

async function call(path: string, init: RequestInit, attempt = 0): Promise<Response> {
  let res: Response
  try {
    res = await fetch(GARMIN_RELAY + path, init)
  } catch {
    throw new GarminError('Could not reach the Garmin relay. Check your connection.', 'network')
  }
  // No relay header: the request never reached a relay (e.g. a static host serving index.html,
  // or `npm run preview`, which doesn't use the dev-server proxy)
  if (!res.headers.get(RELAY_HEADER)) {
    throw new GarminError(
      "The Garmin connection isn't available on this site yet. Run the app with npm run dev.",
      'no-relay',
    )
  }
  // The relay answered, but Garmin (or its firewall) sent a web page instead of data
  if (!res.ok && res.status !== 429 && (res.headers.get('content-type') ?? '').includes('text/html')) {
    throw new GarminError(
      `Garmin refused the request (HTTP ${res.status}). If your key is right, wait a few minutes and try again: repeated attempts can be blocked for a while.`,
      'unexpected',
    )
  }
  if (res.status === 429 && attempt < 3) {
    const body = await res.json().catch(() => ({}))
    await sleep(((body as { retryInSeconds?: number }).retryInSeconds ?? 20) * 1000 + 500)
    return call(path, init, attempt + 1)
  }
  if (res.status === 429) throw new GarminError('Garmin is rate-limiting requests. Try again in a minute.', 'rate-limit')
  return res
}

export interface FetchProgress {
  done: number
  total: number
  step: string
}

export async function fetchGarmin(
  apiKey: string,
  { days = 84, onProgress = (_p: FetchProgress) => {} } = {},
): Promise<GarminRaw> {
  const today = new Date()
  const start = addDays(today, -(days - 1))
  const chunks: [string, string][] = []
  for (let s = start; s <= today; s = addDays(s, CHUNK_DAYS)) {
    const e = addDays(s, CHUNK_DAYS - 1)
    chunks.push([iso(s), iso(e > today ? today : e)])
  }
  const total = 3 + chunks.length * 4
  let done = 0
  const step = (name: string) => onProgress({ done: ++done, total, step: name })

  // 1. Exchange the key for a 24 h token (the response body is the token itself).
  // Keys are plain ASCII; anything else (e.g. a "…" picked up while copying) can't be sent in a header.
  const key = apiKey.trim()
  if (!/^[\x21-\x7E]+$/.test(key)) {
    throw new GarminError("This key contains characters a Garmin key doesn't have. Copy it again.", 'bad-key')
  }
  const tokenRes = await call('/personalapitoken-service/personal-api/personal-api-key/token', {
    method: 'POST',
    headers: { Accept: '*/*', Authorization: `ApiKey ${key}` },
  })
  if (tokenRes.status === 400 || tokenRes.status === 401 || tokenRes.status === 403) {
    throw new GarminError('Garmin rejected this API key. Check that you copied all of it and that it has not expired.', 'bad-key')
  }
  if (!tokenRes.ok) throw new GarminError(`Garmin answered ${tokenRes.status} to the key exchange.`, 'unexpected')
  const token = (await tokenRes.text()).trim()
  step('Signed in')

  const get = async (path: string): Promise<any> => {
    const res = await call(path, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })
    if (res.status === 204) return null
    if (!res.ok) throw new GarminError(`Garmin answered ${res.status} for ${path.split('?')[0]}.`, 'unexpected')
    const text = await res.text()
    return text ? JSON.parse(text) : null
  }
  const ranged = async (name: string, pathFor: (s: string, e: string) => string) => {
    const out: any[] = []
    for (const [s, e] of chunks) {
      const data = await get(pathFor(s, e))
      out.push(...(Array.isArray(data) ? data : data == null ? [] : [data]))
      step(name)
    }
    return out
  }

  // 2. Runs and other activities (up to 300, newest first)
  const activities: any[] = []
  for (let offset = 0; offset < 300; offset += 100) {
    const page = await get(
      `/activitylist-service/activities/search/activities?start=${offset}&limit=100&startDate=${iso(start)}&endDate=${iso(today)}`,
    )
    if (!Array.isArray(page) || page.length === 0) break
    activities.push(...page)
    if (page.length < 100) break
  }
  step('Activities')

  // 3. Daily wellness, sleep, HRV, VO2 max, heart-rate zones
  const dailySummaries = await ranged('Daily summaries', (s, e) => `/usersummary-service/v2/dailysummaries?startDate=${s}&endDate=${e}`)
  const sleepSummaries = await ranged('Sleep', (s, e) => `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${s}&endDate=${e}`)
  const hrvSummaries = await ranged('HRV', (s, e) => `/hrv-service/hrv/daily/${s}/${e}`)
  const vo2max = await ranged('VO2 max', (s, e) => `/metrics-service/metrics/maxmet/daily/${s}/${e}`)
  const heartRateZones = (await get('/biometric-service/heartRateZones/v2')) ?? []
  step('Heart-rate zones')

  return { start: iso(start), end: iso(today), activities, dailySummaries, sleepSummaries, hrvSummaries, vo2max, heartRateZones }
}
