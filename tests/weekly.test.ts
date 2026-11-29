import { test } from 'node:test'
import assert from 'node:assert/strict'
import { weeklyVolume } from '../src/plan/weekly.ts'

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)

test('a sick week does not shrink the target to last week + 10%', () => {
  // Most recent first: sick week, then three normal weeks
  const v = weeklyVolume([5, 30, 32, 34])
  assert.equal(v.comeback, true)
  assert.equal(v.usualKm, 31) // median of 5, 30, 32, 34
  assert.equal(v.targetKm, 31 * 0.75)
  assert.equal(v.capKm, 31) // no +10% while coming back
})

test('comeback never asks for more than the usual week', () => {
  // 20 < 70% of 30: comeback at max(20 * 1.1, 75% of 30) = 22.5
  const v = weeklyVolume([20, 30, 30, 30])
  assert.equal(v.comeback, true)
  near(v.targetKm, 22.5)
  // The larger of the two applies, never above usual
  const w = weeklyVolume([28, 42, 42, 42]) // 28 < 29.4 (70%); 28 * 1.1 = 30.8 < 31.5 (75%)
  near(w.targetKm, 31.5)
  const x = weeklyVolume([0.65 * 40, 40, 40, 40]) // 26 * 1.1 = 28.6 < 30
  assert.ok(x.targetKm <= x.usualKm)
})

test('normal weeks: target is the usual week, cap 10% above', () => {
  const v = weeklyVolume([30, 28, 32, 30])
  assert.equal(v.comeback, false)
  assert.equal(v.usualKm, 30)
  assert.equal(v.targetKm, 30)
  near(v.capKm, 33)
})

test('one huge week does not inflate the usual week', () => {
  const v = weeklyVolume([30, 60, 30, 30])
  assert.equal(v.usualKm, 30)
  assert.equal(v.targetKm, 30)
})

test('a slightly lighter last week is not a comeback', () => {
  const v = weeklyVolume([24, 30, 30, 30]) // 80% of usual
  assert.equal(v.comeback, false)
  assert.equal(v.targetKm, 30)
})

test('little or no history keeps the 10 km minimum cap', () => {
  assert.deepEqual(weeklyVolume([]), { usualKm: 0, targetKm: 10, capKm: 10, comeback: false })
  const v = weeklyVolume([0, 0])
  assert.equal(v.comeback, false)
  assert.equal(v.capKm, 10)
  assert.equal(v.targetKm, 10)
})
