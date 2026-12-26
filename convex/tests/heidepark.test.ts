import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COASTER, STATION } from '../../src/game/features/heidepark/layout.ts'
import type { Id } from '../_generated/dataModel'
import { afterRide, isAtPlatform } from '../lib/heidepark.ts'

const [mia, tom] = ['mia', 'tom'] as Array<Id<'users'>>
const NOW = 1_800_000_000_000

test('two who get off at the same time rode together', () => {
  const first = afterRide({}, mia, NOW)
  assert.equal(first?.together, false)
  const second = afterRide(first!.home, tom, NOW + 900)
  assert.equal(second?.together, true)
  assert.equal(second?.tells, true)
})

test('the diary does not write down every round', () => {
  const again = afterRide(
    { last: { by: mia, at: NOW }, toldAt: NOW - 200_000 },
    tom,
    NOW + 900,
  )
  assert.equal(again?.together, true)
  assert.equal(again?.tells, false)
})

test('one after the other is not together', () => {
  const { together } = afterRide(
    { last: { by: mia, at: NOW } },
    tom,
    NOW + 52_000,
  )!
  assert.equal(together, false)
})

test('nobody gets off twice in a round', () => {
  assert.equal(
    afterRide({ last: { by: mia, at: NOW } }, mia, NOW + 9_000),
    null,
  )
})

test('the platform is where the browser draws it', () => {
  for (const z of [COASTER.z, STATION.z + STATION.d / 2])
    assert.ok(isAtPlatform({ place: 'town', x: STATION.x, z }))
  assert.equal(isAtPlatform({ place: 'town', x: 0, z: 0 }), false)
  assert.equal(isAtPlatform({ place: 'flat', ...STATION }), false)
})
