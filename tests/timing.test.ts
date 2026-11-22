import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planForSlot } from '../src/plan/timing.ts'
import type { BasePlan } from '../src/plan/basePlan.ts'

const base = {
  sessionType: 'tempo', intensity: 'hard', title: 'Tempo', distanceKm: 8,
  reasons: [], steps: [{ kind: 'run', distanceKm: 8, note: '' }],
} as unknown as BasePlan

test('time and check-in combine to reduce the displayed plan', () => {
  assert.equal(planForSlot(base, 'morning', 'great').distanceKm, 8)
  assert.equal(planForSlot(base, 'midday', 'great').distanceKm, 7)
  assert.equal(planForSlot(base, 'evening', 'great').distanceKm, 6)
  assert.equal(planForSlot(base, 'morning', 'ok').distanceKm, 6.5)
  assert.equal(planForSlot(base, 'evening', 'tired').distanceKm, 3.5)
  assert.equal(planForSlot(base, 'morning', 'tired').sessionType, 'easy')
  assert.equal(planForSlot(base, 'morning', 'sore').sessionType, 'rest')
})

test('rest and short adjusted distances remain rest', () => {
  assert.equal(planForSlot({ ...base, sessionType: 'rest', distanceKm: 0 }, 'evening', 'great').distanceKm, 0)
  assert.equal(planForSlot({ ...base, distanceKm: 2 }, 'evening', 'tired').sessionType, 'rest')
})
