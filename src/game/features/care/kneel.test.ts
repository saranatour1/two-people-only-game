import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SOFA_SEATS, sitsOnSofa } from '../../../../convex/lib/care.ts'
import { FLAT_LEVEL } from '../../world/levels.ts'
import { isFree } from '../../world/path.ts'
import { RESTING_PLACES } from '../../world/pet-places.ts'
import { SEATS } from '../../world/seats.ts'
import { boxScene } from '../../world/pet-places.ts'
import { besideBox, floorWith, kneelAt } from './kneel.ts'

const apart = (
  one: { x: number; z: number },
  other: { x: number; z: number },
) => Math.hypot(one.x - other.x, one.z - other.z)

test('there is room for both of you at every place of the pet', () => {
  for (const pet of RESTING_PLACES)
    for (const away of [0.62, 0.8]) {
      const you = { x: pet.x + 0.5, z: pet.z + 0.5 }
      const first = kneelAt(FLAT_LEVEL, pet, { you, partner: null, away })
      assert.ok(first && isFree(FLAT_LEVEL, first, 0.26))
      const second = kneelAt(FLAT_LEVEL, pet, { you, partner: first, away })
      assert.ok(second && isFree(FLAT_LEVEL, second, 0.26))
      assert.ok(apart(first, second) >= 0.85)
      for (const at of [first, second]) {
        assert.ok(Math.abs(apart(at, pet) - away) < 0.001)
        // Facing it.
        assert.ok(Math.abs(at.x + Math.sin(at.turn) * away - pet.x) < 0.001)
      }
    }
})

test('there is room for both of you beside the box', () => {
  for (const size of [1, 1.15, 1.65]) {
    const pet = boxScene(size)
    const away = besideBox(size)
    const floor = floorWith(size)
    const you = { x: pet.x, z: pet.z - 1 }
    const first = kneelAt(floor, pet, { you, partner: null, away })
    assert.ok(first)
    assert.ok(kneelAt(floor, pet, { you, partner: first, away }))
  }
})

test('the server knows the seats of the sofa', () => {
  const seats = SEATS.filter(({ group }) => group === 'sofa')
  assert.deepEqual(
    seats.map(({ x, z }) => [x, z]),
    SOFA_SEATS.z.map((z) => [SOFA_SEATS.x, z]),
  )
  const [{ x, z }] = seats
  const gesture = { id: 'sit-hold-left' }
  assert.ok(sitsOnSofa({ place: 'flat', x, z, gesture }))
  assert.ok(!sitsOnSofa({ place: 'flat', x, z }))
  assert.ok(!sitsOnSofa({ place: 'town', x, z, gesture }))
  assert.ok(!sitsOnSofa({ place: 'flat', x: 3, z, gesture }))
  assert.ok(!sitsOnSofa(undefined))
})
