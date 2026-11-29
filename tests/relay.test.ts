import { test } from 'node:test'
import assert from 'node:assert/strict'
import relay, { garminTarget, isAllowed } from '../api/garmin.ts'

const TOKEN = 'personalapitoken-service/personal-api/personal-api-key/token'

test('reads the Garmin path from the rewrite or the URL, keeping the query', () => {
  assert.deepEqual(
    garminTarget('https://app.example/api/garmin?path=hrv-service/hrv/daily/2026-11-01/2026-11-22'),
    { path: 'hrv-service/hrv/daily/2026-11-01/2026-11-22', query: '' },
  )
  assert.deepEqual(
    garminTarget('https://app.example/api/garmin/usersummary-service/v2/dailysummaries?startDate=2026-11-01&endDate=2026-11-22'),
    { path: 'usersummary-service/v2/dailysummaries', query: '?startDate=2026-11-01&endDate=2026-11-22' },
  )
})

test('only the endpoints the import uses are allowed', () => {
  assert.equal(isAllowed('POST', TOKEN), true)
  assert.equal(isAllowed('GET', TOKEN), false)
  assert.equal(isAllowed('GET', 'sleep-service/sleep/dailySleepSummariesByDate'), true)
  assert.equal(isAllowed('GET', 'userprofile-service/userprofile/settings'), false) // profile: never needed
  assert.equal(isAllowed('GET', 'hrv-service/hrv/daily/../../userprofile-service'), false)
  assert.equal(isAllowed('DELETE', 'sleep-service/sleep/dailySleepSummariesByDate'), false)
})

test('requests from other sites are refused before anything is forwarded', async () => {
  let forwarded = false
  const realFetch = globalThis.fetch
  globalThis.fetch = (async () => { forwarded = true; return new Response('{}') }) as typeof fetch
  try {
    const res = await relay.fetch(new Request(`https://app.example/api/garmin?path=${TOKEN}`, {
      method: 'POST', headers: { Origin: 'https://evil.example', Authorization: 'ApiKey x' },
    }))
    assert.equal(res.status, 403)
    assert.equal(forwarded, false)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('an unparsable Origin ("null") is refused, not a crash', async () => {
  const res = await relay.fetch(new Request(`https://app.example/api/garmin?path=${TOKEN}`, {
    method: 'POST', headers: { Origin: 'null', Authorization: 'ApiKey x' },
  }))
  assert.equal(res.status, 403)
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
})

test('a Garmin HTML error page can never run as a page on our site', async () => {
  const realFetch = globalThis.fetch
  globalThis.fetch = (async () => new Response('<html><script>x</script></html>', {
    status: 403, headers: { 'content-type': 'text/html' },
  })) as typeof fetch
  try {
    const res = await relay.fetch(new Request('https://app.example/api/garmin?path=sleep-service/sleep/dailySleepSummariesByDate'))
    assert.equal(res.status, 403)
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    assert.match(res.headers.get('content-security-policy') ?? '', /default-src 'none'.*sandbox/)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('forwards only Authorization and Accept, and is never cached', async () => {
  let seen: { url: string; headers: Headers; method: string } | null = null
  const realFetch = globalThis.fetch
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen = { url, headers: new Headers(init.headers), method: init.method ?? 'GET' }
    return new Response('token-text', { status: 200, headers: { 'content-type': 'text/plain' } })
  }) as typeof fetch
  try {
    const res = await relay.fetch(new Request(`https://app.example/api/garmin?path=${TOKEN}`, {
      method: 'POST',
      headers: { Origin: 'https://app.example', Authorization: 'ApiKey x', Accept: '*/*', Cookie: 'session=1', 'X-Other': 'y' },
    }))
    assert.equal(res.status, 200)
    assert.equal(await res.text(), 'token-text')
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.equal(res.headers.get('x-pocketpacer-relay'), 'vercel')
    assert.equal(seen!.url, `https://personal.connectapi.garmin.com/${TOKEN}`)
    assert.equal(seen!.method, 'POST')
    assert.deepEqual([...seen!.headers.keys()].sort(), ['accept', 'authorization'])
  } finally {
    globalThis.fetch = realFetch
  }
})
