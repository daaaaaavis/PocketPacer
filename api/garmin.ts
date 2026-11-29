/**
 * Vercel function: relay for the Garmin Connect Personal API (milestone 8a).
 *
 * Garmin blocks direct browser calls (CORS), so the app sends /api/garmin/<path> here and this
 * function forwards it to Garmin. Locally, the Vite dev server does the same (vite.config.ts).
 *
 * Safeguards (docs/integrations-plan.md):
 * - Only the Garmin endpoints the import uses (allowlist), POST only for the token exchange.
 * - Only requests from our own site (Origin must match when present).
 * - Only Authorization and Accept are forwarded; nothing is logged, stored or cached.
 */

const GARMIN = 'https://personal.connectapi.garmin.com'
const TOKEN_PATH = 'personalapitoken-service/personal-api/personal-api-key/token'

/** Read-only data endpoints used by src/data/garminFetch.ts */
const GET_PREFIXES = [
  'activitylist-service/activities/search/activities',
  'usersummary-service/v2/dailysummaries',
  'sleep-service/sleep/dailySleepSummariesByDate',
  'hrv-service/hrv/daily/',
  'metrics-service/metrics/maxmet/daily/',
  'biometric-service/heartRateZones/v2',
]

/**
 * On every relay response: tells the app a relay answered (see RELAY_HEADER in src/data/garminFetch.ts),
 * and makes sure whatever Garmin returns (even an HTML error page) can never run as a page on our site.
 */
const RELAY = {
  'X-PocketPacer-Relay': 'vercel',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
}

const deny = (status: number, message: string) => Response.json({ error: message }, { status, headers: RELAY })

/** Same site only. A present but unparsable Origin (e.g. "null" from a sandboxed frame) is refused. */
function sameOrigin(origin: string | null, host: string): boolean {
  if (!origin) return true // same-origin GETs carry no Origin header
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** The Garmin path and query, from the rewrite (?path=...) or directly from the URL */
export function garminTarget(requestUrl: string): { path: string; query: string } {
  const url = new URL(requestUrl)
  const params = new URLSearchParams(url.search)
  let path = params.get('path')
  params.delete('path')
  if (path == null) path = url.pathname.replace(/^\/api\/garmin\/?/, '')
  path = path.replace(/^\/+/, '')
  const query = params.toString()
  return { path, query: query ? `?${query}` : '' }
}

export function isAllowed(method: string, path: string): boolean {
  if (path.includes('..') || path.includes('//')) return false
  if (method === 'POST') return path === TOKEN_PATH
  if (method === 'GET') return GET_PREFIXES.some((p) => path.startsWith(p))
  return false
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    // Own site only: browsers send Origin on POST and on cross-site requests
    if (!sameOrigin(request.headers.get('origin'), url.host)) return deny(403, 'Not allowed from this site.')

    const { path, query } = garminTarget(request.url)
    if (!isAllowed(request.method, path)) return deny(404, 'Unknown Garmin endpoint.')

    const headers = new Headers()
    for (const name of ['authorization', 'accept']) {
      const value = request.headers.get(name)
      if (value) headers.set(name, value)
    }

    let upstream: Response
    try {
      upstream = await fetch(`${GARMIN}/${path}${query}`, { method: request.method, headers })
    } catch {
      return deny(502, 'Could not reach Garmin.')
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
        ...RELAY,
      },
    })
  },
}
