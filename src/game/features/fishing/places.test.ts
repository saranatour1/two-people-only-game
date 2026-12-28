import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  SHORTEST_CAST_M,
  WATERS,
  castTo,
} from '../../../../convex/lib/fishing.ts'
import type { Water } from '../../../../convex/lib/fishing.ts'
import { isWithin } from '../../outdoors/places.ts'
import { parked, touches } from '../../outdoors/obstacles.ts'
import { contains, loadTown } from '../../outdoors/town.ts'
import { BLOCKS as ENCLOSURES, islandAt } from '../tiergarten/places.ts'
import { kalmarTrack, nachtflugTrack } from '../heidepark/coasters.ts'
import {
  BLOCKS as PARK_BLOCKS,
  ISLAND,
  LAKES,
  MIDDLE,
  PLATFORMS,
  RAILWAY,
  RAPIDS,
  WRECK,
  distanceTo,
  isWet as isWetInPark,
} from '../heidepark/layout.ts'
import { BLOCKS, arrivalAt, from } from './places.ts'

const RAW = readFileSync('src/assets/soltau/town.json', 'utf8')
globalThis.fetch = async () => new Response(RAW)
const town = await loadTown()
const FENCES = [...ENCLOSURES, ...PARK_BLOCKS]
const RIDE_CLEARANCE_M = 6
const WRECK_REACH = { x: 18, z: 15 }
const isWet = (x: number, z: number) =>
  (town.water.some((ring) => contains(ring, x, z)) &&
    islandAt({ x, z }) === 0) ||
  (isWetInPark({ x, z }) && !contains(ISLAND, x, z))

function toEdge(x: number, z: number) {
  let least = Infinity
  for (let i = 0; i < town.edging.length; i += 4) {
    const [ax, az, bx, bz] = town.edging.slice(i, i + 4)
    const [dx, dz] = [bx - ax, bz - az]
    const along = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)
    const t = Math.min(1, Math.max(0, along))
    least = Math.min(least, Math.hypot(ax + dx * t - x, az + dz * t - z))
  }
  return Math.min(
    least,
    ...LAKES.map((shore) => distanceTo(shore, { x, z }, true)),
  )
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
      assert.ok(isWithin(x, z), `${x}, ${z} is out of reach`)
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

const parkWaters = WATERS.filter(({ lake }: Water) => lake)

test('there are fishing places all over the Heide Park', () => {
  assert.ok(parkWaters.length >= 6)
  for (const one of parkWaters)
    for (const other of parkWaters)
      if (one !== other)
        assert.ok(
          Math.hypot(
            one.stands[0].x - other.stands[0].x,
            one.stands[0].z - other.stands[0].z,
          ) > 25,
          `${one.id} and ${other.id}`,
        )
})

test('no line in the Heide Park gets caught in a ride', () => {
  const tracks = [kalmarTrack(), nachtflugTrack()].flatMap(({ spots }) =>
    spots.map(({ x, z }) => ({ x: x + MIDDLE.x, z: z + MIDDLE.z })),
  )
  for (const { id, stands, turn, far } of parkWaters)
    for (const stand of stands)
      for (let out = 0; out <= far; out += 0.5) {
        const at = from(stand, turn, out)
        const where = `${id}, ${out} m out`
        for (const { x, z } of tracks)
          assert.ok(
            Math.hypot(x - at.x, z - at.z) > RIDE_CLEARANCE_M,
            `${where}: a coaster`,
          )
        assert.ok(
          Math.abs(at.x - MIDDLE.x - WRECK.x) > WRECK_REACH.x ||
            Math.abs(at.z - MIDDLE.z - WRECK.z) > WRECK_REACH.z,
          `${where}: the wreck`,
        )
        assert.ok(
          distanceTo(RAPIDS.line, at, true) > RAPIDS.half + 2,
          `${where}: a raft`,
        )
        assert.ok(distanceTo(RAILWAY, at, true) > 3, `${where}: the train`)
        for (const { x, z, w, d } of Object.values(PLATFORMS))
          assert.ok(
            Math.abs(at.x - x) > w / 2 + 2 || Math.abs(at.z - z) > d / 2 + 2,
            `${where}: a platform`,
          )
      }
})
