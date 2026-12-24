import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_DAY } from './clock.ts'
import {
  FLEET,
  MOST,
  NOTHING,
  isInRow,
  isRiding,
  minutesCost,
  placeOf,
  swept,
} from './rental.ts'
import type { State } from './rental.ts'

const NOW = 1_800_000_000_000
const MINUTE = 60_000
const [one] = FLEET
const me = 'me' as keyof State['rides']
const at = (ago: number) => ({ x: 5, z: 6, turn: 1, at: NOW - ago })

test('every one of them has its own id', () => {
  assert.equal(new Set(FLEET.map(({ id }) => id)).size, FLEET.length)
})

test('only full minutes count, and never more than the most', () => {
  assert.equal(minutesCost(NOW, NOW + MINUTE - 1), 0)
  assert.equal(minutesCost(NOW, NOW + MINUTE), 1)
  assert.equal(minutesCost(NOW, NOW + 3.5 * MINUTE), 3)
  assert.equal(minutesCost(NOW, NOW + 500 * MINUTE), MOST)
  // The clocks of two computers are never quite the same.
  assert.equal(minutesCost(NOW + 2_000, NOW), 0)
})

test('one that was left somewhere is there until the next day', () => {
  assert.deepEqual(placeOf(NOTHING, one, NOW), one)
  const left = { parked: { [one.id]: at(1_000) }, rides: {} }
  assert.equal(placeOf(left, one, NOW).x, 5)
  const old = { parked: { [one.id]: at(GAME_DAY + 1) }, rides: {} }
  assert.deepEqual(placeOf(old, one, NOW), one)
  assert.deepEqual(swept(old, NOW), {})
  assert.deepEqual(swept(left, NOW), left.parked)
})

test('nobody collects one that somebody still rides', () => {
  const state: State = {
    parked: { [one.id]: at(GAME_DAY * 2) },
    rides: { [me]: { id: one.id, since: NOW - GAME_DAY * 2 } },
  }
  assert.equal(placeOf(state, one, NOW).x, 5)
  assert.deepEqual(swept(state, NOW), state.parked)
})

test('whatever stands in its row is where it belongs', () => {
  for (const { id, x, z } of FLEET) assert.ok(isInRow({ x, z }), id)
  assert.ok(!isInRow({ x: one.x + 5, z: one.z }))
})

test('whoever closed the game or got off no longer has it', () => {
  const spot = { place: 'town', gesture: { id: 'e-bike' } }
  assert.ok(isRiding({ online: true, spot }, 0, NOW))
  assert.ok(!isRiding({ online: false, spot }, 0, NOW))
  assert.ok(!isRiding({ online: true, spot: { place: 'flat' } }, NOW, NOW))
  const walking = { online: true, spot: { place: 'town' } }
  assert.ok(isRiding(walking, NOW - 500, NOW))
  assert.ok(!isRiding(walking, NOW - 10_000, NOW))
})
