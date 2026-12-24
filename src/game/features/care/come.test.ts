import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FLAT_LEVEL } from '../../world/levels.ts'
import { findPath, isFree } from '../../world/path.ts'
import { RESTING_PLACES, petRadius } from '../../world/pet-places.ts'
import { SEATS } from '../../world/seats.ts'
import { comeTo } from './come.ts'

const PERSON = 0.26
const CAT = { radius: petRadius(true), reach: 0.52 }
const DOG = { radius: petRadius(false), reach: 0.66 }

/** Everywhere somebody can stand, each time looking another way. */
const stands = Array.from({ length: 14 * 2 }, (_, right) =>
  Array.from({ length: 10 * 2 }, (_, down) => ({
    x: -7 + right / 2,
    z: -5 + down / 2,
    turn: right + down * 2,
  })),
)
  .flat()
  .filter((at) => isFree(FLAT_LEVEL, at, PERSON))
const seats = SEATS.filter(({ place }) => place === 'flat')

for (const [name, body] of Object.entries({ cat: CAT, dog: DOG }))
  test(`a ${name} gets to whoever calls it, wherever that is`, () => {
    for (const them of [...stands, ...seats]) {
      const at = comeTo(FLAT_LEVEL, them, body)
      const where = JSON.stringify({ x: them.x, z: them.z, at })
      assert.ok(isFree(FLAT_LEVEL, at, body.radius), where)
      assert.ok(findPath(FLAT_LEVEL, RESTING_PLACES[0], at, body.radius), where)
      assert.ok(Math.hypot(at.x - them.x, at.z - them.z) < 1.9, where)
    }
  })

test('it sits down in front of you and looks at you', () => {
  const at = comeTo(FLAT_LEVEL, { x: -2, z: 1.5, turn: 0 }, CAT)
  assert.equal(at.x, -2)
  assert.ok(at.z > 2 && at.z < 2.3)
  assert.equal(Math.abs(at.turn), Math.PI)
})
