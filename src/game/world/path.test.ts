import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAIR_SEATS, blocksOf, seatGroup } from '../features/air/places.ts'
import type { ChairIs } from '../features/air/places.ts'
import { lapOf } from '../features/care/lap.ts'
import { FLAT, FLAT_LEVEL } from './levels.ts'
import type { Level } from './levels.ts'
import { findPath, isClear, isFree, nearestFree } from './path.ts'
import type { Point } from './path.ts'
import {
  RESTING_PLACES,
  FURNITURE,
  SULKING_PLACES,
  boxBlock,
  boxScene,
  petRadius,
  sceneFor,
} from './pet-places.ts'
import { SEATS } from './seats.ts'

const MOODS = [
  'loved',
  'ate',
  'hungry',
  'refused',
  'bored',
  'played',
  'atToys',
  'box',
] as const

/** The flat, with the armchair in one of its two places. */
const flatWith = (chair: ChairIs): Level => ({
  ...FLAT_LEVEL,
  blocks: [...FLAT_LEVEL.blocks, ...blocksOf(chair, 'open')],
})
const seatsWith = (chair: ChairIs) => [
  ...SEATS,
  ...CHAIR_SEATS.filter(({ id }) => id === seatGroup(chair)),
]

/** Every place a pet stands: the biggest dog, and the smallest cat. */
const stops = (climbs: boolean, chair: ChairIs): Array<Point> => {
  const flat = flatWith(chair)
  const radius = petRadius(climbs)
  const looks = climbs ? ['ginger-cat', 'maine-coon'] : ['german-shepherd']
  const laps = seatsWith(chair).flatMap((seat) =>
    looks.flatMap((look) => lapOf(seat, look) ?? []),
  )
  assert.ok(laps.length > 0)
  // Where it jumps from.
  const feet = laps.map(({ foot }) => foot)
  const high = [...(climbs ? FURNITURE : []), ...laps]
  return [
    FLAT.carrier,
    ...feet.map((foot) => nearestFree(flat, foot, radius)),
    ...RESTING_PLACES,
    ...SULKING_PLACES,
    ...MOODS.map((mood) => sceneFor(mood, climbs ? 0.44 : 0.66)),
    ...high.map((to) => nearestFree(flat, to, radius)),
  ]
}

for (const [climbs, chair] of [
  [true, 'front'],
  [false, 'front'],
  [true, 'aside'],
  [false, 'aside'],
] as const)
  test(`a ${climbs ? 'cat' : 'big dog'} finds its way round the furniture to everywhere it goes, with the armchair ${chair}`, () => {
    const radius = petRadius(climbs)
    const flat = flatWith(chair)
    const all = stops(climbs, chair)
    for (const from of all)
      for (const to of all) {
        assert.ok(isFree(flat, to, radius), JSON.stringify(to))
        const path = findPath(flat, from, to, radius)
        assert.ok(path, `${JSON.stringify(from)} to ${JSON.stringify(to)}`)
        assert.deepEqual(path.at(-1), to)
        let at: Point = from
        for (const next of path) {
          assert.ok(isClear(flat, at, next, radius - 0.001))
          at = next
        }
      }
  })

// The boxes of a cat, a Maine Coon and a big dog.
for (const size of [1, 1.15, 1.65])
  test(`everybody still gets everywhere with a box of size ${size} on the floor`, () => {
    const climbs = size < 1.5
    const radius = petRadius(climbs)
    for (const chair of ['front', 'aside'] as const) {
      const flat = flatWith(chair)
      const floor = { ...flat, blocks: [...flat.blocks, boxBlock(size)] }
      const box = boxScene(size)
      const foot = nearestFree(floor, box, radius)
      const out = Math.hypot(foot.x - box.x, foot.z - box.z)
      assert.ok(out < 1, `jumps ${out} m`)
      for (const place of stops(climbs, chair)) {
        const to = nearestFree(floor, place, radius)
        assert.ok(findPath(floor, foot, to, radius), JSON.stringify(place))
      }
      // People too, from the front door to every seat, and past the box.
      const seats = seatsWith(chair).filter((seat) => seat.place === 'flat')
      for (const { id, leave } of seats) {
        assert.ok(isFree(floor, leave[0], 0.26), id)
        assert.ok(findPath(floor, flat.start, leave[0], 0.26), id)
      }
    }
  })

test('it only jumps from right beside the furniture', () => {
  for (const to of FURNITURE) {
    const foot = nearestFree(FLAT_LEVEL, to, petRadius(true))
    assert.ok(Math.hypot(foot.x - to.x, foot.z - to.z) < 1)
  }
})

const ROOM = { bounds: { minX: 0, maxX: 4, minZ: 0, maxZ: 4 }, blocks: [] }

test('nothing in the way means straight there', () => {
  const to = { x: 3, z: 3 }
  assert.deepEqual(findPath(ROOM, { x: 1, z: 1 }, to, 0.2), [to])
})

test('a wall from side to side cannot be passed', () => {
  const walled = { ...ROOM, blocks: [{ x: 2, z: 2, w: 4, d: 0.4 }] }
  assert.equal(findPath(walled, { x: 1, z: 1 }, { x: 3, z: 3 }, 0.2), null)
})

test('big dogs only fit on the sofa, and nobody lies on a sleeping person', () => {
  for (const seat of [...SEATS, ...CHAIR_SEATS]) {
    assert.equal(lapOf(seat, 'husky') !== null, seat.group === 'sofa')
    assert.equal(
      lapOf(seat, 'calico-cat') !== null,
      seat.pose === 'sit' && seat.place === 'flat',
    )
  }
  assert.equal(lapOf(null, 'husky'), null)
})
