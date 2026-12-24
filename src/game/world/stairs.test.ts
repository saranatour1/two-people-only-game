import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HALL, STAIRS_LEVEL, inFrontDoor, onLanding } from './levels.ts'
import { findPath } from './path.ts'
import { USUAL_REACH_M } from './spot.ts'

const PLAYER = 0.26
const height = STAIRS_LEVEL.height!

test('everybody gets from their flat down to the front door', () => {
  for (const flat of [0, 1, 2, 3])
    for (const outfit of [0, 1] as const) {
      const start = onLanding(flat, outfit)
      const way = findPath(STAIRS_LEVEL, start, inFrontDoor(outfit), PLAYER)
      assert.ok(way, `flat ${flat}`)
    }
})

test('the stairs lead down without a jump', () => {
  assert.equal(height(HALL.door.x, 0.5), 0)
  assert.equal(height(HALL.door.x, HALL.door.z), HALL.floor)
  for (let z = 0.5; z > HALL.door.z; z -= 0.02)
    assert.ok(height(HALL.door.x, z) - height(HALL.door.x, z - 0.02) < 0.02)
  // Beside them is the landing.
  assert.equal(height(0, -1.2), 0)
})

test('you come in within reach of the front door', () => {
  for (const outfit of [0, 1] as const) {
    const { x, z } = inFrontDoor(outfit)
    assert.ok(Math.hypot(x - HALL.door.x, z - HALL.door.z) < USUAL_REACH_M)
  }
})
