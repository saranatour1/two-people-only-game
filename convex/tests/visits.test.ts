import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Id } from '../_generated/dataModel'
import {
  WAITS_AT_DOOR_MS,
  doorX,
  petGreetsStranger,
  isAtDoor,
  isGuest,
  isWaiting,
} from '../lib/visits.ts'

const now = 1_800_000_000_000
const id = <T extends 'users' | 'households'>(name: string) => name as Id<T>

test('nobody waits at a door for ever', () => {
  assert.ok(!isWaiting(undefined, now))
  assert.ok(isWaiting({ at: now }, now + WAITS_AT_DOOR_MS - 1))
  assert.ok(!isWaiting({ at: now }, now + WAITS_AT_DOOR_MS))
})

test('only whoever stands at that door can be let in', () => {
  const at = { place: 'stairs', x: doorX(1), z: -1.2 }
  assert.ok(isAtDoor(at, 1))
  assert.ok(!isAtDoor(at, 3))
  assert.ok(!isAtDoor({ ...at, place: 'town' }, 1))
  assert.ok(!isAtDoor(undefined, 1))
})

test('only whoever was let in is a guest', () => {
  const guests = [
    { userId: id<'users'>('a'), householdId: id<'households'>('h'), flat: 1 },
  ]
  assert.ok(isGuest({ guests }, 'a'))
  assert.ok(!isGuest({ guests }, 'b'))
  assert.ok(!isGuest(undefined, 'a'))
})

test('dogs like every stranger, and cats do not', () => {
  const lucks = [0, 0.3, 0.65, 0.99]
  assert.ok(
    lucks.every((luck) => petGreetsStranger('dog', () => luck) !== 'hates'),
  )
  assert.equal(
    petGreetsStranger('cat', () => 0.99),
    'hates',
  )
  assert.equal(
    petGreetsStranger('cat', () => 0),
    'loves',
  )
})
