import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FLOORS,
  WAITING_IN_HOUSE,
  HOME_LANE_FIELDS,
  PIECES,
  RING_FIELDS,
} from '../../../../convex/lib/museum.ts'
import { areJoined } from '../../world/levels.ts'
import { covers } from '../toes/stub.ts'
import {
  BOARD,
  DOOR,
  FLIGHT_A,
  FLIGHT_B,
  FOOT_A,
  FOOT_B,
  HEAD_A,
  HEAD_B,
  LEVELS,
  SEATS,
  STOREY_HEIGHT_M,
  besideStairs,
  floorAt,
} from './places.ts'
import { describe, placeOf, wayOf } from './track.ts'

const free = (place: (typeof FLOORS)[number], x: number, z: number) => {
  const { bounds, blocks } = LEVELS[place]
  return (
    x > bounds.minX + 0.26 &&
    x < bounds.maxX - 0.26 &&
    z > bounds.minZ + 0.26 &&
    z < bounds.maxZ - 0.26 &&
    !blocks.some((block) => covers(block, x, z))
  )
}

test('both flights lead from one floor to the next without a jump', () => {
  const walks = [
    ['museum', 'museum-up', FOOT_A, HEAD_A],
    ['museum-up', 'museum-top', FOOT_B, HEAD_B],
  ] as const
  for (const [low, high, foot, head] of walks) {
    for (const [from, to, start, end] of [
      [low, high, foot, head],
      [high, low, head, foot],
    ] as const) {
      let place = from as (typeof FLOORS)[number]
      let before = LEVELS[place].height!(start.x, start.z)
      let changes = 0
      for (let step = 0; step <= 200; step++) {
        const share = step / 200
        const x = start.x + (end.x - start.x) * share
        const z = start.z + (end.z - start.z) * share
        const next = floorAt(place, x, z)
        if (next !== place) {
          before += next === high ? -STOREY_HEIGHT_M : STOREY_HEIGHT_M
          place = next
          changes++
        }
        const height = LEVELS[place].height!(x, z)
        assert.ok(Math.abs(height - before) < 0.1, `${place} ${x} ${z}`)
        assert.ok(free(place, x, z), `stuck on ${place} at ${x}, ${z}`)
        before = height
      }
      assert.equal(place, to)
      assert.equal(changes, 1)
      assert.equal(before, 0)
      assert.ok(areJoined(from, to))
    }
  }
})

test('nobody flickers between two floors halfway', () => {
  for (let share = 0; share <= 1; share += 0.01) {
    const x = FLIGHT_A.from + (FLIGHT_A.to - FLIGHT_A.from) * share
    const next = floorAt('museum', x, FLIGHT_A.z)
    if (next === 'museum-up')
      assert.equal(floorAt('museum-up', x, FLIGHT_A.z), 'museum-up')
    const z = FLIGHT_B.from + (FLIGHT_B.to - FLIGHT_B.from) * share
    if (floorAt('museum-up', FLIGHT_B.x, z) === 'museum-top')
      assert.equal(floorAt('museum-top', FLIGHT_B.x, z), 'museum-top')
  }
})

test('you arrive and get up where you can stand', () => {
  for (const place of FLOORS) {
    const { start } = LEVELS[place]
    assert.ok(free(place, start.x, start.z), place)
  }
  assert.ok(free('museum', DOOR.x + 1.72, DOOR.z))
  for (const { id, leave } of SEATS)
    assert.ok(
      leave.some(({ x, z }) => free('museum-top', x, z)),
      id,
    )
})

test('every step of the board has a place of its own on it', () => {
  const taken = new Set<string>()
  for (const side of [0, 1])
    for (let piece = 0; piece < PIECES; piece++) {
      const { x, z } = placeOf(side, piece, WAITING_IN_HOUSE)
      taken.add(`${x.toFixed(2)} ${z.toFixed(2)}`)
    }
  for (let step = 0; step < RING_FIELDS + HOME_LANE_FIELDS; step++)
    for (const side of [0, 1]) {
      const { x, z } = placeOf(side, 0, step)
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) < BOARD.size / 2)
      taken.add(`${x.toFixed(2)} ${z.toFixed(2)}`)
    }
  assert.equal(taken.size, 2 * PIECES + RING_FIELDS + 2 * HOME_LANE_FIELDS)
})

test('neighbours on the ring touch, also at its end', () => {
  const near = (one: number, other: number) => {
    const [a, b] = [placeOf(0, 0, one), placeOf(0, 0, other)]
    return Math.hypot(a.x - b.x, a.z - b.z)
  }
  for (let step = 1; step < RING_FIELDS + HOME_LANE_FIELDS; step++)
    assert.ok(near(step - 1, step) < 0.67, `${step}`)
  assert.deepEqual(placeOf(0, 0, RING_FIELDS / 2), placeOf(1, 0, 0))
})

test('pieces hop over every field, forwards and back', () => {
  assert.deepEqual(wayOf(3, 6), [3, 4, 5, 6])
  assert.deepEqual(wayOf(6, 4), [6, 5, 4])
  assert.deepEqual(wayOf(WAITING_IN_HOUSE, 0), [WAITING_IN_HOUSE, 0])
})

test('a move says what it does', () => {
  const kicks = { piece: 0, from: 15 }
  const say = (from: number, to: number, own: Array<number>, kick = false) =>
    describe({ piece: 0, from, to, kicks: kick ? kicks : null }, own, 'Ben')
  assert.equal(
    say(WAITING_IN_HOUSE, 0, [WAITING_IN_HOUSE, 4]),
    'Bring a piece in',
  )
  assert.equal(
    say(WAITING_IN_HOUSE, 0, [WAITING_IN_HOUSE, 4], true),
    'Bring a piece in and kick Ben out',
  )
  assert.equal(say(3, 7, [3, WAITING_IN_HOUSE]), 'Go 4 on')
  assert.equal(say(3, 7, [3, 9]), 'Back piece: go 4 on')
  assert.equal(
    say(12, 8, [12, 9], true),
    'Front piece: go back and kick Ben out',
  )
  assert.equal(say(22, RING_FIELDS, [22, 9]), 'Front piece: go home')
})

test('two people who take the stairs do not end up in one spot', () => {
  const ends = [
    ['museum', FOOT_A],
    ['museum-up', HEAD_A],
    ['museum-up', FOOT_B],
    ['museum-top', HEAD_B],
  ] as const
  for (const [place, end] of ends) {
    assert.deepEqual(besideStairs(end, 0), end)
    const { x, z } = besideStairs(end, 1)
    assert.ok(Math.hypot(x - end.x, z - end.z) > 0.8, place)
    assert.ok(free(place, x, z), place)
    assert.equal(floorAt(place, x, z), place)
  }
})
