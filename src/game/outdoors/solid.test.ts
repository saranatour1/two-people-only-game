import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { SHIFTS } from '../../../convex/lib/catalog.ts'
import { GAME_DAY } from '../../../convex/lib/clock.ts'
import { PAVEMENTS } from '../../../convex/lib/obsessions.ts'
import {
  BOTTLE_SPOTS,
  FAR_SPOTS,
  FIND_SPOTS,
  BOTTLE_MACHINE,
} from '../../../convex/lib/sleep.ts'
import { OUTSIDE as BOWLING } from '../features/bowling/places.ts'
import { SIGNAL_POST } from '../features/death/railway.ts'
import { BLOCKS as DONER } from '../features/doner/places.ts'
import { BLOCKS as PUB } from '../features/drinks/places.ts'
import { BLOCKS as FRIDAY, REGULARS } from '../features/friday/places.ts'
import { lastFriday } from '../features/friday/time.ts'
import { BLOCKS as REGISTRY } from '../features/family/places.ts'
import { BLOCKS as HEIDEPARK } from '../features/heidepark/layout.ts'
import { TIMETABLE } from '../features/offices/places.ts'
import { EGG_SPOTS, blocksOf } from '../features/people/eggs.ts'
import { ERRAND_SPOTS } from '../features/people/errand-spots.ts'
import { ROUTES, whereabouts } from '../features/people/routes.ts'
import {
  SPECIAL_OFFERS,
  POWER_BOX,
  ROADWORKS,
} from '../features/police/places.ts'
import { BLOCKS as FISHING } from '../features/fishing/places.ts'
import { BLOCKS as RACING } from '../features/racing/course.ts'
import { BLOCKS as RENTAL } from '../features/rental/places.ts'
import { BLOCKS as TIERGARTEN } from '../features/tiergarten/places.ts'
import { BLOCKS as TRASH } from '../features/trash/places.ts'
import { BLOCKS as POST } from '../features/post/places.ts'
import { RACK } from '../features/trouble/places.ts'
import { beside } from '../world/levels.ts'
import type { Block } from '../world/levels.ts'
import { parked, touches } from './obstacles.ts'
import { JOBS, WALKING_LIMITS, isWithin, jobAt } from './places.ts'
import { GABLES, CANOPY_POSTS, LAMP_POSTS, STORE_FRONT } from './storefront.ts'
import { loadTown } from './town.ts'

const town = JSON.parse(readFileSync('src/assets/soltau/town.json', 'utf8'))
const cars = parked(town.cars)

const FEATURES: Record<string, ReadonlyArray<Block>> = {
  doner: DONER,
  pub: PUB,
  friday: FRIDAY,
  registry: REGISTRY,
  fishing: FISHING,
  racing: RACING,
  rental: RENTAL,
  tiergarten: TIERGARTEN,
  'heide park': HEIDEPARK,
  post: POST,
  trash: TRASH,
  eggs: blocksOf(EGG_SPOTS.filter(({ id }) => id !== 'pumpkin')),
  machine: [{ ...BOTTLE_MACHINE, w: 1.2, d: 0.75 }],
  offers: [{ ...SPECIAL_OFFERS, w: 1.8, d: 0.9 }],
  roadworks: [{ ...ROADWORKS, w: 2.6, d: 1.2 }],
  'power box': [{ ...POWER_BOX, w: 0.5, d: 1.2 }],
  'bike rack': [{ x: RACK.x, z: RACK.z, w: 0.5, d: 1.7 }],
  signal: [{ ...SIGNAL_POST, w: 0.2, d: 0.2 }],
  timetable: [{ x: TIMETABLE.x, z: TIMETABLE.z, w: 0.7, d: 1.9 }],
}
const all = Object.entries(FEATURES).flatMap(([name, blocks]) =>
  blocks.map((block) => ({ name, ...block })),
)
const isIn = (
  block: Block,
  { x, z }: { x: number; z: number },
  wide = 0,
  deep = wide,
) =>
  Math.abs(block.x - x) < block.w / 2 + wide - 0.01 &&
  Math.abs(block.z - z) < block.d / 2 + deep - 0.01

test('nothing in the streets stands in something of another feature', () => {
  const cut = all.flatMap((one, index) =>
    all
      .slice(index + 1)
      .filter(
        (other) =>
          other.name !== one.name && isIn(one, other, other.w / 2, other.d / 2),
      )
      .map((other) => `${one.name} and ${other.name} at ${one.x}, ${one.z}`),
  )
  assert.deepEqual(cut, [])
})

test('nothing stands in a parked car', () => {
  for (const { name, x, z, w, d } of all)
    for (const [right, down] of [
      [0, 0],
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ])
      assert.equal(
        cars.find((car) =>
          touches(car, { x: x + (right * w) / 2, z: z + (down * d) / 2 }, 0.01),
        ),
        undefined,
        `${name} at ${x}, ${z}`,
      )
})

test('nothing lies or waits inside something solid', () => {
  for (const at of [
    ...BOTTLE_SPOTS,
    ...FIND_SPOTS,
    ...FAR_SPOTS,
    ...PAVEMENTS,
    ...Object.values(ERRAND_SPOTS),
  ])
    assert.equal(
      all.find((block) => isIn(block, at, 0.2))?.name,
      undefined,
      `${at.x}, ${at.z}`,
    )
})

test('nobody walks through any of it on their round', () => {
  for (const id of Object.keys(ROUTES))
    for (let s = 0; s < 1_000; s += 0.5) {
      const at = whereabouts(id, 1_798_000_000 + s)!
      assert.equal(
        all.find((block) => isIn(block, at, 0.2))?.name,
        undefined,
        `${id} at ${at.x}, ${at.z}`,
      )
    }
})

test('nobody walks through any of it to the Friday table and back', () => {
  const [, theirBench] = FRIDAY
  const solid = all.filter(
    ({ x, z }) => x !== theirBench.x || z !== theirBench.z,
  )
  const { from, to } = lastFriday(9_000 * GAME_DAY)
  for (const id of Object.keys(REGULARS))
    for (let s = from / 1000 - 400; s < to / 1000 + 400; s += 0.5) {
      const at = whereabouts(id, s)!
      const where = `${id} at ${at.x}, ${at.z}`
      assert.equal(
        solid.find((block) => isIn(block, at, 0.2))?.name,
        undefined,
        where,
      )
      assert.ok(!cars.some((car) => touches(car, at, 0.2)), where)
    }
})

test('the front of the supermarket is as solid as it looks', async () => {
  globalThis.fetch = async () => Response.json(town)
  const { inBuilding } = await loadTown()
  const isWall = (u: number, v: number) =>
    inBuilding(...STORE_FRONT.at(u, v)) !== undefined
  for (const [from, to] of GABLES)
    for (let u = from + 0.1; u < to; u += 0.5) {
      for (let v = 0; v < 2.6; v += 0.2) assert.ok(isWall(u, v), `${u}, ${v}`)
      assert.ok(!isWall(u, 2.7), `${u}`)
    }
  assert.ok(isWall(26.5, 0.7))
  assert.ok(!isWall(26.5, 1))
  for (const { x, z } of [JOBS.shelves, ERRAND_SPOTS.supermarket])
    assert.equal(inBuilding(x, z), undefined)
})

test('whoever looks for easter eggs can reach them', async () => {
  globalThis.fetch = async () => Response.json(town)
  const { inBuilding } = await loadTown()
  for (const { id, place, x, z } of EGG_SPOTS) {
    if (place !== 'town') continue
    assert.equal(inBuilding(x, z), undefined, id)
    assert.ok(isWithin(x, z), id)
  }
})

test('both of you can walk away from every job', async () => {
  globalThis.fetch = async () => Response.json(town)
  const { inBuilding } = await loadTown()
  for (const name of [...SHIFTS.map((shift) => shift.name), 'Salt pretzels'])
    for (const outfit of [0, 1] as const) {
      const at = beside(jobAt({ name }), outfit)
      const where = `${name}, ${outfit}`
      assert.equal(inBuilding(at.x, at.z), undefined, where)
      assert.ok(!cars.some((car) => touches(car, at, 0.3)), where)
      assert.equal(all.find((block) => isIn(block, at, 0.3))?.name, undefined)
    }
})

test('both of you come out of the bowling hall onto free ground', async () => {
  globalThis.fetch = async () => Response.json(town)
  const { inBuilding } = await loadTown()
  for (const outfit of [0, 1] as const) {
    const at = beside(BOWLING, outfit)
    assert.equal(inBuilding(at.x, at.z), undefined)
    assert.ok(isWithin(at.x, at.z))
    assert.ok(!cars.some((car) => touches(car, at, 0.3)))
    assert.equal(all.find((block) => isIn(block, at, 0.3))?.name, undefined)
  }
})

test('no car that you can walk to is parked in a wall or in a post', async () => {
  globalThis.fetch = async () => Response.json(town)
  const { inBuilding } = await loadTown()
  const posts = [
    ...[CANOPY_POSTS.from, CANOPY_POSTS.to].map((u) =>
      STORE_FRONT.at(u, CANOPY_POSTS.out),
    ),
    ...LAMP_POSTS.map(([u, v]) => STORE_FRONT.at(u, v)),
  ]
  const edge = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]
  const { minX, maxX, minZ, maxZ } = WALKING_LIMITS
  for (const car of cars) {
    const { x, z, turn, wide, long } = car
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue
    for (const left of edge)
      for (const ahead of edge)
        assert.equal(
          inBuilding(
            x + left * wide * Math.cos(turn) + ahead * long * Math.sin(turn),
            z - left * wide * Math.sin(turn) + ahead * long * Math.cos(turn),
          ),
          undefined,
          `${x}, ${z}`,
        )
    for (const [px, pz] of posts)
      assert.ok(!touches(car, { x: px, z: pz }, 0.2), `${x}, ${z}`)
  }
})
