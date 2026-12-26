import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { WALKING_LIMITS } from './places.ts'
import {
  CLEAR_OF_RAILS_M,
  besideTracks,
  closestOffTracks,
  toRails,
} from './rails.ts'
import { loadTown } from './town.ts'

const RAW = readFileSync('src/assets/soltau/town.json', 'utf8')
globalThis.fetch = async () => new Response(RAW)
const { rails, inBuilding } = await loadTown()
const LONG = 0.9
const isFree = (x: number, z: number) =>
  inBuilding(x, z) === undefined &&
  x > WALKING_LIMITS.minX &&
  x < WALKING_LIMITS.maxX &&
  z > WALKING_LIMITS.minZ &&
  z < WALKING_LIMITS.maxZ

const ends = ({ x, z, turn }: { x: number; z: number; turn: number }) =>
  [-1, 0, 1].map((share) => ({
    x: x + Math.sin(turn) * share * LONG,
    z: z + Math.cos(turn) * share * LONG,
  }))

test('a bike left on any track ends up close by and off all of them', () => {
  let moved = 0
  for (let x = WALKING_LIMITS.minX + 1; x < WALKING_LIMITS.maxX; x += 2)
    for (let z = 230; z < WALKING_LIMITS.maxZ; z += 1) {
      if (!isFree(x, z) || toRails(rails, { x, z }) > 1) continue
      for (const turn of [0, 1.3, 2.9]) {
        const left = besideTracks({ x, z, turn }, LONG, isFree, rails)
        moved++
        for (const end of ends(left)) {
          assert.ok(toRails(rails, end) >= CLEAR_OF_RAILS_M, `${x}, ${z}`)
          assert.ok(isFree(end.x, end.z), `${x}, ${z}`)
        }
        assert.equal(left.turn, turn)
        assert.ok(Math.hypot(left.x - x, left.z - z) < 18, `${x}, ${z}`)
      }
    }
  assert.ok(moved > 100)
})

test('a bike beside the tracks stays where it was left', () => {
  const bike = { x: -611, z: 243.5, turn: 1 }
  assert.equal(
    besideTracks(bike, LONG, () => false, rails),
    bike,
  )
})

test('a bike goes off the tracks even where nothing around looks free', () => {
  const [x, z] = rails[2].find(([at]) => at > -660)!
  const left = besideTracks({ x, z, turn: 0 }, LONG, () => false, rails)
  assert.ok(toRails(rails, left) >= CLEAR_OF_RAILS_M)
})

test('a wish for one side of the tracks is kept, or finds nothing', () => {
  const [x, z] = rails[2].find(([at]) => at > -660)!
  const bike = { x, z, turn: 0 }
  assert.equal(
    closestOffTracks(bike, LONG, () => false, rails),
    null,
  )
  const north = closestOffTracks(bike, LONG, (_, to) => to < z, rails)!
  assert.ok(north.z < z)
  assert.ok(toRails(rails, north) >= CLEAR_OF_RAILS_M)
})
