import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  MAX_HEALTH,
  MAX_OFFENCES,
  healthAfter,
  withOffence,
} from '../lib/health.ts'

test('health starts full and stays from 0 to 100', () => {
  assert.equal(healthAfter(undefined, 0), MAX_HEALTH)
  assert.equal(healthAfter(undefined, -30), 70)
  assert.equal(healthAfter(20, -30), 0)
  assert.equal(healthAfter(0, 15), 15)
  assert.equal(healthAfter(90, 30), MAX_HEALTH)
})

test('only the latest offences are kept, and the old list is not changed', () => {
  const before = Array.from({ length: MAX_OFFENCES }, (_, at) => ({
    kind: 'noise',
    at,
  }))
  const after = withOffence(before, { kind: 'theft', at: 99 })
  assert.equal(before.length, MAX_OFFENCES)
  assert.equal(after.length, MAX_OFFENCES)
  assert.deepEqual(after[0], { kind: 'noise', at: 1 })
  assert.deepEqual(after.at(-1), { kind: 'theft', at: 99 })
  assert.equal(withOffence(undefined, { kind: 'theft', at: 1 }).length, 1)
})
