import { test } from 'node:test'
import assert from 'node:assert/strict'
import { daysBetween, rebaseToToday } from '../src/data/rebase.ts'
import type { DemoData } from '../src/data/demo.ts'

const sample = {
  version: 1,
  anchorDate: '2026-11-20',
  range: { fromDay: -10, toDay: 0 },
  hrZones: null,
  activities: [{ day: 0 }, { day: -3 }],
  daily: [{ day: 0 }],
  sleep: [{ day: -1 }],
  hrv: [{ day: 0 }],
  vo2max: [{ day: -5 }],
} as unknown as DemoData

test('days between calendar dates, across a DST change', () => {
  assert.equal(daysBetween(new Date(2026, 10, 20), new Date(2026, 10, 22)), 2)
  assert.equal(daysBetween(new Date(2026, 2, 28), new Date(2026, 2, 30)), 2) // EU DST starts Mar 29
  assert.equal(daysBetween(new Date(2026, 10, 22, 23, 30), new Date(2026, 10, 22, 0, 5)), 0)
})

test('an import from 2 days ago is shifted 2 days into the past', () => {
  const r = rebaseToToday(sample, new Date(2026, 10, 22, 15))
  assert.deepEqual(r.range, { fromDay: -12, toDay: -2 })
  assert.deepEqual(r.activities.map((a) => a.day), [-2, -5])
  assert.equal(r.daily[0].day, -2)
  assert.equal(r.sleep[0].day, -3)
  assert.equal(r.hrv[0].day, -2)
  assert.equal(r.vo2max[0].day, -7)
})

test('same-day imports and the demo (no anchor) are unchanged', () => {
  assert.equal(rebaseToToday(sample, new Date(2026, 10, 20, 9)), sample)
  const demoLike = { ...sample, anchorDate: undefined }
  assert.equal(rebaseToToday(demoLike, new Date(2026, 10, 22)), demoLike)
})

test('the original data is not modified', () => {
  rebaseToToday(sample, new Date(2026, 10, 25))
  assert.equal(sample.activities[0].day, 0)
})
