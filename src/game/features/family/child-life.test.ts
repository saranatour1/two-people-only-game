import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIXED, FLAT, FLAT_LEVEL } from '../../world/levels.ts'
import { findPath, isFree } from '../../world/path.ts'
import {
  BED,
  PLACES,
  RADIUS,
  SULKS_AT,
  arrivedAt,
  placeAt,
  walkOn,
} from './child-life.ts'

const floor = { ...FLAT_LEVEL, blocks: [...FLAT_LEVEL.blocks, BED] }
const all = [...PLACES, SULKS_AT]

test('the child can walk from everywhere it goes to everywhere else', () => {
  for (const from of all) {
    assert.ok(isFree(floor, from, RADIUS), JSON.stringify(from))
    for (const to of all) assert.ok(findPath(floor, from, to, RADIUS))
  }
})

test('it plays where it is in nobody’s way', () => {
  for (const place of PLACES)
    for (const { x, z } of [...Object.values(FIXED), FLAT.toys, FLAT.bowl])
      assert.ok(Math.hypot(place.x - x, place.z - z) > 1.4)
})

test('its bed stands on nothing else', () => {
  for (const { x, z, w, d } of FLAT_LEVEL.blocks)
    assert.ok(
      Math.abs(x - BED.x) >= (w + BED.w) / 2 ||
        Math.abs(z - BED.z) >= (d + BED.d) / 2,
      JSON.stringify({ x, z }),
    )
})

test('it goes somewhere else each time, and arrives', () => {
  for (let seconds = 0; seconds < 21 * 12; seconds += 21)
    assert.notEqual(placeAt(seconds), placeAt(seconds + 21))
  const walk = arrivedAt(PLACES[0])
  for (let i = 0; i < 400; i++) walkOn(walk, PLACES[3], 0.05, floor)
  assert.equal(walk.walking, false)
  assert.ok(Math.hypot(walk.x - PLACES[3].x, walk.z - PLACES[3].z) < 0.01)
  assert.equal(walk.turn, PLACES[3].turn)
})
