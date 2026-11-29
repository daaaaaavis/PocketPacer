import { z } from 'zod'

/**
 * Weather for the planned run hour (Milestone 2c), from Open-Meteo (free, no key).
 *
 * Defaults to a demo city; a user can select another location. Times are requested as Unix
 * timestamps (UTC) and matched to the user's local clock in the browser, so no time zone or
 * other user detail is sent. Forecasts are cached for 30 minutes in this browser; if the
 * network fails, the last forecast is shown and labelled as cached.
 */

export const DEMO_CITY = { name: 'Amsterdam', latitude: 52.37, longitude: 4.89 }
export interface WeatherLocation { name: string; latitude: number; longitude: number }
/** Most recent recorded activity with an explicitly supplied weather location. */
export function locationFromActivities(activities: readonly { day: number; weatherLocation?: WeatherLocation }[]): WeatherLocation | null {
  return activities.filter(a => a.day <= 0 && a.weatherLocation).sort((a, b) => b.day - a.day)[0]?.weatherLocation ?? null
}

/**
 * The city the user picked, saved in this browser. It always wins over the activity location and the
 * demo default, and stays until the user picks another one (switching data sources doesn't touch it).
 */
const SAVED_LOCATION_KEY = 'pocketpacer.weatherLocation.v1'
const SavedLocation = z.object({
  name: z.string().min(1).max(200),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  countryCode: z.string().regex(/^[A-Z]{2}$/).optional(),
})
export type SavedLocation = z.infer<typeof SavedLocation>

export function loadSavedLocation(): SavedLocation | null {
  try {
    const parsed = SavedLocation.safeParse(JSON.parse(localStorage.getItem(SAVED_LOCATION_KEY) ?? 'null'))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function saveLocation(location: SavedLocation): void {
  try { localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(SavedLocation.parse(location))) } catch { /* private window: this session only */ }
}

const CACHE_KEY = 'pocketpacer.weather.v2:'
const FRESH_MS = 30 * 60_000

const Hourly = z.object({
  time: z.array(z.number()),
  temperature_2m: z.array(z.number().nullable()),
  apparent_temperature: z.array(z.number().nullable()),
  precipitation_probability: z.array(z.number().nullable()),
  precipitation: z.array(z.number().nullable()),
  weather_code: z.array(z.number().nullable()),
  wind_speed_10m: z.array(z.number().nullable()),
  wind_gusts_10m: z.array(z.number().nullable()),
})
type Hourly = z.infer<typeof Hourly>

export interface Weather {
  city: string
  hourStart: number // epoch ms of the forecast hour
  tempC: number
  feelsLikeC: number
  rainChancePct: number
  precipMm: number
  windKmh: number
  gustKmh: number
  code: number
  description: string
  /** 'live' = fetched just now or within 30 min; 'cached' = network failed, older forecast */
  freshness: 'live' | 'cached'
  fetchedAt: number
}

/** WMO weather interpretation codes → short description */
const WMO: [number[], string][] = [
  [[0], 'clear'],
  [[1, 2], 'partly cloudy'],
  [[3], 'overcast'],
  [[45, 48], 'fog'],
  [[51, 53, 55], 'drizzle'],
  [[56, 57], 'freezing drizzle'],
  [[61, 63], 'rain'],
  [[65], 'heavy rain'],
  [[66, 67], 'freezing rain'],
  [[71, 73, 75, 77], 'snow'],
  [[80, 81], 'rain showers'],
  [[82], 'violent rain showers'],
  [[85, 86], 'snow showers'],
  [[95], 'thunderstorm'],
  [[96, 99], 'thunderstorm with hail'],
]
const describe = (code: number) => WMO.find(([codes]) => codes.includes(code))?.[1] ?? 'unknown conditions'

/** A compact symbol for the forecast conditions at the selected hour. */
export function weatherIcon(code: number): string {
  if (code === 0) return '☀️'
  if (code === 1 || code === 2) return '🌤️'
  if (code === 3) return '☁️'
  if (code === 45 || code === 48) return '🌫️'
  if ([56, 57, 66, 67, 71, 73, 75, 77, 85, 86].includes(code)) return '🌨️'
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return '🌧️'
  if ([95, 96, 99].includes(code)) return '⛈️'
  return '🌡️'
}

/** Local start hours of the time-of-day slots (see docs/workout-timing.md) and a default hour for each */
const SLOT_HOURS = { morning: [5, 11, 7], midday: [12, 16, 12], evening: [17, 23, 18] } as const

/** Today's hour for a slot: the usual start hour if it falls inside the slot, otherwise the slot default. */
export function slotHour(slot: keyof typeof SLOT_HOURS, usualStartHour: number | null, now = new Date()): Date {
  const [from, to, fallback] = SLOT_HOURS[slot]
  const h = usualStartHour != null && usualStartHour >= from && usualStartHour <= to ? usualStartHour : fallback
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), h)
}

function cacheKey(location: WeatherLocation) { return CACHE_KEY + location.latitude + ',' + location.longitude }
function readCache(location: WeatherLocation): { hourly: Hourly; fetchedAt: number } | null {
  try {
    const raw = localStorage.getItem(cacheKey(location))
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeCache(location: WeatherLocation, hourly: Hourly, fetchedAt: number) {
  try {
    localStorage.setItem(cacheKey(location), JSON.stringify({ hourly, fetchedAt }))
  } catch {
    /* ignore */
  }
}

function pick(location: WeatherLocation, hourly: Hourly, hour: Date, freshness: Weather['freshness'], fetchedAt: number): Weather | null {
  const i = hourly.time.indexOf(Math.floor(hour.getTime() / 1000))
  if (i < 0) return null
  const n = (xs: (number | null)[]) => xs[i] ?? 0
  return {
    city: location.name,
    hourStart: hour.getTime(),
    tempC: Math.round(n(hourly.temperature_2m)),
    feelsLikeC: Math.round(n(hourly.apparent_temperature)),
    rainChancePct: Math.round(n(hourly.precipitation_probability)),
    precipMm: Math.round(n(hourly.precipitation) * 10) / 10,
    windKmh: Math.round(n(hourly.wind_speed_10m)),
    gustKmh: Math.round(n(hourly.wind_gusts_10m)),
    code: n(hourly.weather_code),
    description: describe(n(hourly.weather_code)),
    freshness,
    fetchedAt,
  }
}

/** Forecast for one hour, or null when no forecast is available at all. */
export async function forecastFor(hour: Date, location: WeatherLocation = DEMO_CITY): Promise<Weather | null> {
  const cached = readCache(location)
  if (cached && Date.now() - cached.fetchedAt < FRESH_MS) {
    const w = pick(location, cached.hourly, hour, 'live', cached.fetchedAt)
    if (w) return w
  }
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m',
    timeformat: 'unixtime',
    timezone: 'GMT',
    forecast_days: '2',
  }).toString()
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const hourly = Hourly.parse((await res.json()).hourly)
    const fetchedAt = Date.now()
    writeCache(location, hourly, fetchedAt)
    return pick(location, hourly, hour, 'live', fetchedAt)
  } catch {
    return cached ? pick(location, cached.hourly, hour, 'cached', cached.fetchedAt) : null
  }
}

/** Statements for the AI and the UI, with warnings worked out in code. */
export function weatherSignals(w: Weather): { summary: string; warnings: string[] } {
  const time = new Date(w.hourStart).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const summary =
    `${time} in ${w.city}: ${w.tempC} °C (feels like ${w.feelsLikeC} °C), ${w.description}, ` +
    `wind ${w.windKmh} km/h, ${w.rainChancePct}% chance of rain` +
    (w.freshness === 'cached' ? ' (cached forecast; it may be out of date)' : '')
  const warnings: string[] = []
  if (w.feelsLikeC >= 27) warnings.push(`HOT: feels like ${w.feelsLikeC} °C. Slow down and drink more.`)
  if (w.feelsLikeC <= -10) warnings.push(`VERY COLD: feels like ${w.feelsLikeC} °C.`)
  if ([56, 57, 66, 67].includes(w.code) || (w.tempC <= 1 && w.precipMm >= 0.2)) warnings.push('ICY: freezing rain or snow on the ground is likely.')
  if (w.code >= 95) warnings.push('THUNDERSTORM expected.')
  if ([65, 82].includes(w.code) || (w.rainChancePct >= 70 && w.precipMm >= 2)) warnings.push('HEAVY RAIN expected.')
  if (w.gustKmh >= 50) warnings.push(`STRONG WIND: gusts up to ${w.gustKmh} km/h.`)
  return { summary, warnings }
}
