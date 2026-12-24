import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  SHORTEST_CAST_M,
  WATERS,
  castTo,
} from '../../../../convex/lib/fishing.ts'
import { WALKING_LIMITS } from '../../outdoors/places.ts'
import { parked, touches } from '../../outdoors/obstacles.ts'
import { contains, loadTown } from '../../outdoors/town.ts'
import { BLOCKS as FENCES, islandAt } from '../tiergarten/places.ts'
import { BLOCKS, arrivalAt, from } from './places.ts'

const RAW = readFileSync('src/assets/soltau/town.json', 'utf8')
globalThis.fetch = async () => new Response(RAW)
const town = await loadTown()
const isWet = (x: number, z: number) =>
  town.water.some((ring) => contains(ring, x, z)) && islandAt({ x, z }) === 0

/** How far a point is from the stones at the edge of the water. */
function toEdge(x: number, z: number) {
  let least = Infinity
  for (let i = 0; i < town.edging.length; i += 4) {
    const [ax, az, bx, bz] = town.edging.slice(i, i + 4)
    const [dx, dz] = [bx - ax, bz - az]
    const along = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)
    const t = Math.min(1, Math.max(0, along))
    least = Math.min(least, Math.hypot(ax + dx * t - x, az + dz * t - z))
  }
  return least
}
const toTree = (x: number, z: number) => {
  let least = Infinity
  for (let i = 0; i < town.trees.length; i += 4)
    least = Math.min(
      least,
      Math.hypot(town.trees[i] / 10 - x, town.trees[i + 1] / 10 - z),
    )
  return least
}

for (const water of WATERS) {
  const { id, stands, turn } = water
  test(`two people can stand beside each other at ${id}`, () => {
    for (const { x, z } of [...stands, arrivalAt(water)]) {
      assert.ok(!isWet(x, z), `${x}, ${z} is in the water`)
      assert.ok(toEdge(x, z) > 0.5, `${x}, ${z} is on the edge`)
      assert.ok(toTree(x, z) > 0.7, `${x}, ${z} is in a tree`)
      assert.equal(town.inBuilding(x, z), undefined)
      assert.ok(x > WALKING_LIMITS.minX && x < WALKING_LIMITS.maxX)
      assert.ok(z > WALKING_LIMITS.minZ && z < WALKING_LIMITS.maxZ)
      for (const block of [...BLOCKS, ...FENCES])
        assert.ok(
          Math.abs(block.x - x) > block.w / 2 + 0.26 ||
            Math.abs(block.z - z) > block.d / 2 + 0.26,
          `${x}, ${z} is in something on the bank`,
        )
    }
    const [one, other] = stands
    assert.ok(Math.hypot(one.x - other.x, one.z - other.z) > 1.6)
  })

  test(`the warden gets to ${id} with dry feet, and stops behind them`, () => {
    const cars = parked(town.cars)
    const { comes, goes } = water.beat
    assert.deepEqual(comes.at(-1), goes[0])
    for (const path of [comes, goes])
      path.slice(1).forEach(([bx, bz], index) => {
        const [ax, az] = path[index]
        const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 3)
        for (let step = 0; step <= steps; step++) {
          const x = ax + ((bx - ax) * step) / steps
          const z = az + ((bz - az) * step) / steps
          assert.ok(!isWet(x, z), `${x}, ${z} is in the water`)
          assert.ok(toTree(x, z) > 0.6, `${x}, ${z} is in a tree`)
          assert.equal(town.inBuilding(x, z), undefined, `${x}, ${z}`)
          assert.ok(!cars.some((car) => touches(car, { x, z }, 0.3)))
          for (const { x: bx, z: bz, w, d } of FENCES)
            assert.ok(
              Math.abs(bx - x) > w / 2 + 0.3 || Math.abs(bz - z) > d / 2 + 0.3,
              `${x}, ${z} is in a fence`,
            )
        }
      })
    const [x, z] = goes[0]
    for (const stand of stands) {
      const away = Math.hypot(stand.x - x, stand.z - z)
      assert.ok(away > 1.4 && away < 4, `${away} m behind them`)
    }
  })

  test(`every cast at ${id} lands in the water`, () => {
    for (const stand of stands)
      for (let power = 0; power <= 1; power += 0.05) {
        const { x, z } = from(stand, turn, castTo(water, power))
        for (const [dx, dz] of [
          [0, 0],
          [0.3, 0],
          [-0.3, 0],
          [0, 0.3],
          [0, -0.3],
        ])
          assert.ok(isWet(x + dx, z + dz), `${x}, ${z} is dry`)
      }
  })

  test(`a fish at ${id} is pulled in over water`, () => {
    for (const stand of stands)
      for (let far = 1.5; far < SHORTEST_CAST_M; far += 0.25) {
        const { x, z } = from(stand, turn, far)
        assert.ok(isWet(x, z), `${far} m out is dry`)
      }
  })
}
