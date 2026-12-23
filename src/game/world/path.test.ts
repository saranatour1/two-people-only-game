import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lapOf } from '../features/care/lap.ts'
import { FLAT, FLAT_LEVEL } from './levels.ts'
import { findPath, isClear, isFree, nearestFree } from './path.ts'
import type { Point } from './path.ts'
import {
  FLOOR,
  FURNITURE,
  SULKING,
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
  'box',
] as const

/** Every place a pet stands: the biggest dog, and the smallest cat. */
const stops = (climbs: boolean): Array<Point> => {
  const radius = petRadius(climbs)
  const looks = climbs ? ['ginger-cat', 'maine-coon'] : ['german-shepherd']
  const laps = SEATS.flatMap((seat) =>
    looks.flatMap((look) => lapOf(seat, look) ?? []),
  )
  assert.ok(laps.length > 0)
  // Where it jumps from.
  const feet = laps.map(({ foot }) => foot)
  const high = [...(climbs ? FURNITURE : []), ...laps]
  return [
    FLAT.carrier,
    ...feet.map((foot) => nearestFree(FLAT_LEVEL, foot, radius)),
    ...FLOOR,
    ...SULKING,
    ...MOODS.map((mood) => sceneFor(mood, climbs ? 0.44 : 0.66)),
    ...high.map((to) => nearestFree(FLAT_LEVEL, to, radius)),
  ]
}

for (const climbs of [true, false])
  test(`a ${climbs ? 'cat' : 'big dog'} finds its way round the furniture to everywhere it goes`, () => {
    const radius = petRadius(climbs)
    const all = stops(climbs)
    for (const from of all)
      for (const to of all) {
        assert.ok(isFree(FLAT_LEVEL, to, radius), JSON.stringify(to))
        const path = findPath(FLAT_LEVEL, from, to, radius)
        assert.ok(path, `${JSON.stringify(from)} to ${JSON.stringify(to)}`)
        assert.deepEqual(path.at(-1), to)
        let at: Point = from
        for (const next of path) {
          assert.ok(isClear(FLAT_LEVEL, at, next, radius - 0.001))
          at = next
        }
      }
  })

// The boxes of a cat, a Maine Coon and a big dog.
for (const size of [1, 1.15, 1.65])
  test(`everybody still gets everywhere with a box of size ${size} on the floor`, () => {
    const climbs = size < 1.5
    const radius = petRadius(climbs)
    const floor = {
      ...FLAT_LEVEL,
      blocks: [...FLAT_LEVEL.blocks, boxBlock(size)],
    }
    const foot = nearestFree(floor, boxScene(size), radius)
    const out = Math.hypot(foot.x - boxScene(size).x, foot.z - boxScene(size).z)
    assert.ok(out < 1, `jumps ${out} m`)
    for (const place of stops(climbs)) {
      const to = nearestFree(floor, place, radius)
      assert.ok(findPath(floor, foot, to, radius), JSON.stringify(place))
    }
    // People too, from the front door to every seat, and past the box.
    const door = FLAT_LEVEL.start
    for (const { id, leave } of SEATS.filter((seat) => seat.place === 'flat')) {
      assert.ok(isFree(floor, leave[0], 0.26), id)
      assert.ok(findPath(floor, door, leave[0], 0.26), id)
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
  for (const seat of SEATS) {
    assert.equal(lapOf(seat, 'husky') !== null, seat.group === 'sofa')
    assert.equal(
      lapOf(seat, 'calico-cat') !== null,
      seat.pose === 'sit' && seat.place === 'flat',
    )
  }
  assert.equal(lapOf(null, 'husky'), null)
})
