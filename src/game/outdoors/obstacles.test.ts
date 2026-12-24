import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  BOTTLE_SPOTS,
  FAR_SPOTS,
  FIND_SPOTS,
} from '../../../convex/lib/sleep.ts'
import { ERRAND_SPOTS } from '../features/people/errand-spots.ts'
import { ROUTES, whereabouts } from '../features/people/routes.ts'
import { parked, touches } from './obstacles.ts'
import { JOBS } from './places.ts'

const town = JSON.parse(readFileSync('src/assets/soltau/town.json', 'utf8'))
const cars = parked(town.cars)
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
  for (const spot of [...BOTTLE_SPOTS, ...FIND_SPOTS, ...FAR_SPOTS])
    assert.equal(inCar(spot, 0.3), undefined)
  for (const spot of FAR_SPOTS) assert.ok(toRails(spot) > 2.5)
})

/** How far a point is from the middle of the nearest track. */
const toRails = ({ x, z }: { x: number; z: number }) =>
  Math.min(
    ...(town.rails as Array<Array<number>>).flatMap((line) =>
      Array.from({ length: line.length / 2 - 1 }, (_, index) => {
        const [ax, az, bx, bz] = line
          .slice(index * 2, index * 2 + 4)
          .map((value) => value / 10)
        const [dx, dz] = [bx - ax, bz - az]
        const along = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)
        const t = Math.min(1, Math.max(0, along))
        return Math.hypot(ax + dx * t - x, az + dz * t - z)
      }),
    ),
  )

test('jobs and favours have room to stand, off the tracks', () => {
  for (const [id, at] of Object.entries({ ...JOBS, ...ERRAND_SPOTS })) {
    assert.equal(inCar(at, 0.9), undefined, id)
    assert.ok(toRails(at) > 2.5, id)
  }
})

test('nobody walks through a parked car on their round', () => {
  for (const id of Object.keys(ROUTES))
    for (let s = 0; s < 1_000; s += 0.5) {
      const at = whereabouts(id, 1_798_000_000 + s)!
      assert.equal(inCar(at, 0.25), undefined, `${id} at ${at.x}, ${at.z}`)
    }
})
