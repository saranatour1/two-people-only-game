import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAIR_SEATS, blocksOf, seatGroup } from '../features/air/places.ts'
import type { ChairIs } from '../features/air/places.ts'
import { CLOSET_SPOT, BESIDE_DOORS } from '../features/closet/places.ts'
import { BAG_AT, STORES } from '../features/kitchen/places.ts'
import { SPEAKER, coneAt } from '../features/police/places.ts'
import { blocksOf as sleepBlocks } from '../features/sleep/places.ts'
import { PILE as TRASH } from '../features/trash/places.ts'
import { CALLER, PARCEL_SPOT } from '../features/trouble/places.ts'
import { TOYS, TOY_IDS, clutterBlocks } from './clutter.ts'
import { SHARED_PLACES, FLAT, FLAT_LEVEL } from './levels.ts'
import type { Block } from './levels.ts'
import { findPath, nearestFree } from './path.ts'
import {
  RESTING_PLACES,
  FURNITURE,
  SULKING_PLACES,
  boxBlock,
  petRadius,
} from './pet-places.ts'
import { SEATS } from './seats.ts'

/**
 * The fullest flat there can be: everything that was ever delivered, found or
 * stolen is there at once. Whoever adds something that stands on the floor adds
 * it here, with the room that it takes up.
 */
const PLAYER = 0.26
const several = (
  name: string,
  blocks: ReadonlyArray<Block>,
): Array<[string, Block]> =>
  blocks.map((block, index) => [`${name} ${index + 1}`, block])

const fullFlat = (chair: ChairIs, box: number): Array<[string, Block]> => [
  ...several('furniture', FLAT_LEVEL.blocks),
  ...several('armchair or window', blocksOf(chair, 'open')),
  ['open box', boxBlock(box)],
  ...several(
    'box, parcel or toy',
    clutterBlocks({
      boxes: 3,
      parcels: ['castle', 'tree', 'tunnel', 'mouse', 'tuna', 'stew'].map(
        (id) => [id, 2] as const,
      ),
      lovedToys: TOY_IDS,
    }),
  ),
  ...several(
    'thing in the bedroom, or bag of bottles',
    sleepBlocks({
      piles: [
        { of: 0, pile: ['rolls'] },
        { of: 1, pile: ['rolls'] },
      ],
      gnomes: 8,
      bag: true,
    }),
  ),
  // Each stands a bit differently, so this is how wide they are turned.
  ...several(
    'cone',
    [0, 1, 2].map((index) => ({ ...coneAt(index), w: 0.41, d: 0.41 })),
  ),
  ['speaker', { ...SPEAKER, w: 0.36, d: 0.4 }],
  ['parcel for a neighbour', { ...PARCEL_SPOT, w: 0.6, d: 0.66 }],
]
/** Low or soft enough to walk over, but nothing may stand in it either. */
const UNDERFOOT: Array<[string, Block]> = [
  ['bowl', { x: FLAT.bowl.x, z: -2.2, w: 0.62, d: 0.42 }],
  ['shopping', { ...BAG_AT, w: 0.4, d: 0.4 }],
  ['wand', { ...TOYS.wand, w: 0.95, d: 0.55 }],
  ['mouse', { ...TOYS.mouse, w: 0.2, d: 0.3 }],
  ['ball', { ...TOYS.ball, w: 0.15, d: 0.15 }],
  ['fish', { ...TOYS.flopper, w: 0.4, d: 0.2 }],
  ['piano', { ...TOYS.piano, w: 0.72, d: 0.4 }],
  // A pizza box, which is the biggest of it all.
  ...several(
    'trash',
    TRASH.map(({ x, z }) => ({ x, z, w: 0.5, d: 0.5 })),
  ),
]
/** These belong together: a chair is pushed under its desk. */
const TOGETHER = [['furniture 8', 'furniture 9']]

/** How deep two things are in each other, in metres. */
const overlap = (one: Block, other: Block) =>
  Math.min(
    (one.w + other.w) / 2 - Math.abs(one.x - other.x),
    (one.d + other.d) / 2 - Math.abs(one.z - other.z),
  )

for (const [chair, box] of [
  ['front', 1],
  ['aside', 1],
  ['front', 1.65],
] as const) {
  const called = `the armchair ${chair} and a box of size ${box}`
  test(`nothing in the flat stands in anything else, with ${called}`, () => {
    const all = [...fullFlat(chair, box), ...UNDERFOOT]
    const cut = all.flatMap(([name, one], index) =>
      all
        .slice(index + 1)
        .filter(([, other]) => overlap(one, other) > 0.011)
        .filter(
          ([next]) =>
            !TOGETHER.some((pair) => pair[0] === name && pair[1] === next),
        )
        .map(
          ([next, other]) =>
            `${name} ${JSON.stringify(one)} and ${next} ${JSON.stringify(other)}`,
        ),
    )
    assert.deepEqual(cut, [])
  })

  test(`everybody still gets round a full flat, with ${called}`, () => {
    const floor = {
      ...FLAT_LEVEL,
      blocks: fullFlat(chair, box).map(([, block]) => block),
    }
    const way = (to: { x: number; z: number }, radius: number, far: number) => {
      const from = nearestFree(floor, floor.start, radius)
      const at = nearestFree(floor, to, radius)
      const off = Math.hypot(at.x - to.x, at.z - to.z)
      assert.ok(off < far, `${JSON.stringify(to)} is ${off} m off`)
      assert.ok(findPath(floor, from, at, radius), JSON.stringify(to))
    }
    const seats = [
      ...SEATS,
      ...CHAIR_SEATS.filter(({ id }) => id === seatGroup(chair)),
    ].filter(({ place }) => place === 'flat')
    for (const { id, leave } of seats)
      assert.ok(
        leave.some(
          (spot) =>
            nearestFree(floor, spot, PLAYER) === spot &&
            findPath(floor, floor.start, spot, PLAYER),
        ),
        `nobody gets up from ${id}`,
      )
    for (const spot of [
      ...Object.values(SHARED_PLACES),
      ...Object.values(STORES).map(({ spot: at }) => at),
      ...BESIDE_DOORS,
      CLOSET_SPOT,
      CALLER,
      FLAT.boxes,
      { x: FLAT.bowl.x, z: FLAT.bowl.z },
      TRASH[0],
    ])
      way(spot, PLAYER, 0.8)
    const climbs = box < 1.5
    for (const spot of [
      ...RESTING_PLACES,
      ...SULKING_PLACES,
      ...(climbs ? FURNITURE : []),
    ])
      way(spot, petRadius(climbs), 1)
  })
}
