import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FLAT_LEVEL,
  JAIL_LEVEL,
  STAIRS_LEVEL,
  beside,
  inCell,
  inFrontDoor,
  inHall,
  onLanding,
} from './levels.ts'
import type { Level } from './levels.ts'
import { SEATS, freeSeat, seatAt } from './seats.ts'

const LEVELS = { flat: FLAT_LEVEL, jail: JAIL_LEVEL }
const isFree = (level: Level, { x, z }: { x: number; z: number }) =>
  x > level.bounds.minX + 0.26 &&
  x < level.bounds.maxX - 0.26 &&
  z > level.bounds.minZ + 0.26 &&
  z < level.bounds.maxZ - 0.26 &&
  !level.blocks.some(
    (block) =>
      Math.abs(x - block.x) < block.w / 2 + 0.26 &&
      Math.abs(z - block.z) < block.d / 2 + 0.26,
  )
const apart = (
  one: { x: number; z: number },
  other: { x: number; z: number },
) => Math.hypot(one.x - other.x, one.z - other.z)

test('everyone can walk away from every seat', () => {
  for (const seat of SEATS) {
    const level = LEVELS[seat.place as keyof typeof LEVELS]
    for (const spot of seat.leave) assert.ok(isFree(level, spot), seat.id)
  }
})

test('a seat is recognised by where somebody is', () => {
  for (const seat of SEATS)
    assert.equal(seatAt(SEATS, seat.place, seat)?.id, seat.id)
  assert.equal(seatAt(SEATS, 'stairs', SEATS[0]), null)
  assert.equal(seatAt(SEATS, 'flat', { x: 3, z: 0.5 }), null)
})

test('two people never get the same seat', () => {
  const at = { x: 1.7, z: 1.9 }
  const ask = { group: 'sofa', place: 'flat', outfit: 0, at } as const
  const first = freeSeat(SEATS, { ...ask, takenId: null })
  assert.equal(first?.id, 'sofa-0')
  const second = freeSeat(SEATS, { ...ask, outfit: 1, takenId: 'sofa-0' })
  assert.equal(second?.id, 'sofa-1')
  const chair = { ...ask, group: 'easy-chair', takenId: 'easy-chair' }
  assert.equal(freeSeat(SEATS, chair), null)
})

test('everyone has their own side of the bed', () => {
  const ask = { group: 'bed', place: 'flat', at: { x: 0, z: 0 } } as const
  for (const outfit of [0, 1] as const)
    assert.equal(
      freeSeat(SEATS, { ...ask, outfit, takenId: null })?.id,
      `bed-${outfit}`,
    )
})

test('two players arrive side by side, never on the same spot', () => {
  const arrivals = [
    ...[0, 1, 2, 3].map(
      (flat) => [(o: 0 | 1) => onLanding(flat, o), STAIRS_LEVEL] as const,
    ),
    [inFrontDoor, STAIRS_LEVEL],
    [inHall, FLAT_LEVEL],
    [inCell, JAIL_LEVEL],
  ] as const
  for (const [arrive, level] of arrivals) {
    assert.ok(apart(arrive(0), arrive(1)) > 0.6)
    assert.ok(isFree(level, arrive(0)) && isFree(level, arrive(1)))
  }
  const sight = { x: 3, z: 4, turn: 1.2 }
  assert.deepEqual(beside(sight, 0), sight)
  assert.ok(apart(sight, beside(sight, 1)) > 0.8)
})
