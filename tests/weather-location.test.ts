import { test } from 'node:test'
import assert from 'node:assert/strict'
import { forecastFor, locationFromActivities, weatherIcon } from '../src/data/weather.ts'

test('activity default uses the most recent recorded city, ignoring future entries', () => {
  const first = { name: 'First', latitude: 1, longitude: 2 }
  const latest = { name: 'Latest', latitude: 3, longitude: 4 }
  assert.deepEqual(locationFromActivities([{ day: -5, weatherLocation: first }, { day: 1, weatherLocation: first }, { day: -1, weatherLocation: latest }]), latest)
  assert.equal(locationFromActivities([{ day: 0 }]), null)
})

test('weather icons reflect the forecast code', () => {
  assert.equal(weatherIcon(0), '☀️')
  assert.equal(weatherIcon(53), '🌧️')
  assert.equal(weatherIcon(71), '🌨️')
  assert.equal(weatherIcon(95), '⛈️')
})

test('weather caches and offline fallback stay tied to the selected coordinates', async () => {
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  } })
  const originalFetch = globalThis.fetch
  const hour = new Date('2026-11-22T12:00:00Z')
  const cityA = { name: 'Riga', latitude: 56.95, longitude: 24.1 }
  const cityB = { name: 'Liepaja', latitude: 56.5, longitude: 21 }
  const fields = ['temperature_2m', 'apparent_temperature', 'precipitation_probability', 'precipitation', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m']
  try {
    globalThis.fetch = async (url) => {
      assert.equal(new URL(String(url)).searchParams.get('latitude'), String(cityA.latitude))
      return new Response(JSON.stringify({ hourly: { time: [hour.getTime() / 1000], ...Object.fromEntries(fields.map(f => [f, [5]])) } }))
    }
    assert.equal((await forecastFor(hour, cityA))?.city, 'Riga')
    globalThis.fetch = async () => { throw new Error('offline') }
    assert.equal(await forecastFor(hour, cityB), null)
    assert.equal((await forecastFor(hour, cityA))?.city, 'Riga')
  } finally { globalThis.fetch = originalFetch }
})
