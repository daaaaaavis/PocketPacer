import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planForSlot } from '../src/plan/timing.ts'
import type { BasePlan } from '../src/plan/basePlan.ts'

const easyTarget = {
  targetZones: { low: 2, high: 2 },
  targetHr: { low: 119, high: 138 },
  targetPace: { low: 423, high: 449 },
  paceEstimated: true,
}
const base = {
  sessionType: 'tempo', intensity: 'hard', title: 'Tempo', distanceKm: 8,
  targetZones: { low: 3, high: 4 }, targetHr: { low: 149, high: 168 }, targetPace: { low: 337, high: 391 },
  reasons: [], steps: [{ kind: 'run', distanceKm: 8, note: '' }], easyTarget,
} as unknown as BasePlan

test('time of day sets the distance', () => {
  assert.equal(planForSlot(base, 'morning').distanceKm, 8)
  assert.equal(planForSlot(base, 'midday').distanceKm, 7)
  assert.equal(planForSlot(base, 'evening').distanceKm, 6)
})

test('morning keeps the planned session; later slots are easy', () => {
  assert.equal(planForSlot(base, 'morning').sessionType, 'tempo')
  assert.equal(planForSlot(base, 'midday').sessionType, 'easy')
  assert.equal(planForSlot(base, 'evening').sessionType, 'easy')
})

test('later slots keep the easy heart-rate and pace targets', () => {
  const evening = planForSlot(base, 'evening')
  assert.deepEqual(evening.targetHr, easyTarget.targetHr)
  assert.deepEqual(evening.targetPace, easyTarget.targetPace)
  assert.equal(evening.paceEstimated, true)
})

test('rest and short adjusted distances remain rest', () => {
  assert.equal(planForSlot({ ...base, sessionType: 'rest', distanceKm: 0 }, 'evening').distanceKm, 0)
  assert.equal(planForSlot({ ...base, distanceKm: 2 }, 'evening').sessionType, 'rest')
})
