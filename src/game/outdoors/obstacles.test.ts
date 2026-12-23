import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BOTTLE_SPOTS, FIND_SPOTS } from '../../../convex/lib/sleep.ts'
import { ROUTES, whereabouts } from '../features/people/routes.ts'
import { parked, touches } from './obstacles.ts'

const cars = parked(
  JSON.parse(readFileSync('public/soltau/town.json', 'utf8')).cars,
)
const inCar = (at: { x: number; z: number }, room: number) =>
  cars.find((car) => touches(car, at, room))

test('a car is as solid as it looks, whichever way it stands', () => {
  // Lengthwise along x, once it is turned by a quarter.
  const car = { x: 10, z: 20, turn: Math.PI / 2, wide: 0.9, long: 2.1 }
  assert.ok(touches(car, { x: 12, z: 20 }, 0.3))
  assert.ok(touches(car, { x: 10, z: 21.1 }, 0.3))
  assert.ok(!touches(car, { x: 10, z: 21.3 }, 0.3))
  assert.ok(!touches(car, { x: 12.5, z: 20 }, 0.3))
})

test('nothing to find lies under a parked car', () => {
  for (const spot of [...BOTTLE_SPOTS, ...FIND_SPOTS])
    assert.equal(inCar(spot, 0.3), undefined)
})

test('nobody walks through a parked car on their round', () => {
  for (const id of Object.keys(ROUTES))
    for (let s = 0; s < 1_000; s += 0.5) {
      const at = whereabouts(id, 1_798_000_000 + s)!
      assert.equal(inCar(at, 0.25), undefined, `${id} at ${at.x}, ${at.z}`)
    }
})
