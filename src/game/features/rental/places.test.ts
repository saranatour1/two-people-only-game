import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FLEET, OWN_BIKE, STANDS } from '../../../../convex/lib/rental.ts'
import { WALKING_LIMITS } from '../../outdoors/places.ts'
import { parked, touches } from '../../outdoors/obstacles.ts'
import { CLEAR_OF_RAILS_M, toRails } from '../../outdoors/rails.ts'
import { contains, loadTown } from '../../outdoors/town.ts'
import { arrivalAt, awayFrom, besideIt } from './places.ts'
import { RIDES, fromMiddle, roll } from './roll.ts'

const RAW = readFileSync('src/assets/soltau/town.json', 'utf8')
globalThis.fetch = async () => new Response(RAW)
const town = await loadTown()
const isNear = (at: { x: number; z: number }) =>
  STANDS.some(({ x, z }) => Math.hypot(at.x - x, at.z - z) < 40)
const cars = parked(town.cars).filter(isNear)
const trees = Array.from({ length: town.trees.length / 4 }, (_, i) => ({
  x: town.trees[i * 4] / 10,
  z: town.trees[i * 4 + 1] / 10,
})).filter(isNear)
const blocked = (x: number, z: number) =>
  [
    [0, 0],
    [0.3, 0],
    [-0.3, 0],
    [0, 0.3],
    [0, -0.3],
  ].some(([dx, dz]) => town.inBuilding(x + dx, z + dz) !== undefined) ||
  town.water.some((ring) => contains(ring, x, z)) ||
  cars.some((car) => touches(car, { x, z }, 0.3)) ||
  trees.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 0.6)

test('your own bike gets out of the rack, and there is room to get off', () => {
  const it = { ...OWN_BIKE, speed: 0, steer: 0 }
  for (let i = 0; i < 90; i++)
    roll(
      'bike',
      it,
      { gas: 1, wheel: 0 },
      { surface: 'paved', stop: false, blocked },
      1 / 60,
    )
  assert.ok(it.z - OWN_BIKE.z > 1.5)
  assert.ok(besideIt(OWN_BIKE, RIDES.bike.long, (x, z) => !blocked(x, z)))
})

for (const stand of STANDS) {
  const { id, x, z } = stand
  test(`there is room for everything in the row at ${id}`, () => {
    assert.ok(x > WALKING_LIMITS.minX && x < WALKING_LIMITS.maxX)
    assert.ok(z > WALKING_LIMITS.minZ && z < WALKING_LIMITS.maxZ)
    for (let left = -1.9; left <= 1.9; left += 0.2)
      for (let ahead = -0.9; ahead <= 2.4; ahead += 0.2) {
        const at = fromMiddle(stand, left, ahead)
        assert.ok(!blocked(at.x, at.z), `${left} left, ${ahead} ahead`)
      }
  })

  test(`the row at ${id} is clear of the tracks`, () => {
    for (const one of FLEET.filter((it) => it.id.startsWith(`${id}-`)))
      for (const share of [-1, 0, 1]) {
        const at = fromMiddle(one, 0, share * RIDES[one.kind].long)
        assert.ok(toRails(town.rails, at) >= CLEAR_OF_RAILS_M, one.id)
      }
  })

  test(`both of you can unlock one from where you arrive at ${id}`, () => {
    const row = FLEET.filter((one) => one.id.startsWith(`${id}-`))
    for (const outfit of [0, 1] as const) {
      const you = arrivalAt(stand, outfit)
      assert.ok(!blocked(you.x, you.z))
      assert.ok(
        row.some((one) => awayFrom(one, RIDES[one.kind].long, you) < 1.25),
      )
    }
  })

  test(`every one of them gets out of the row at ${id}`, () => {
    for (const one of FLEET.filter((it) => it.id.startsWith(`${id}-`))) {
      const it = { x: one.x, z: one.z, turn: one.turn, speed: 0, steer: 0 }
      for (let i = 0; i < 90; i++)
        roll(
          one.kind,
          it,
          { gas: 1, wheel: 0 },
          { surface: 'paved', stop: false, blocked },
          1 / 60,
        )
      assert.ok(Math.hypot(it.x - one.x, it.z - one.z) > 1.5, one.id)
    }
  })
}

test('you get off where there is room, and not into a wall', () => {
  const it = { x: 0, z: 0, turn: 0 }
  assert.ok(besideIt(it, 0.8, () => true)!.x > 0)
  assert.ok(besideIt(it, 0.8, (x) => x < 0)!.x < 0)
  assert.equal(
    besideIt(it, 0.8, () => false),
    null,
  )
})
