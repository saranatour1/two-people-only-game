import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WATERS } from '../../../../convex/lib/fishing.ts'
import type { Water } from '../../../../convex/lib/fishing.ts'
import { BODY, drawnPark } from './drawn.ts'
import {
  ARRIVAL,
  BOARD,
  CENTRES,
  LAMPS,
  MIDDLE,
  NACHTFLUG_WOODS,
  NACHTFLUG_YARD,
  PARK,
  PATHS,
  PLATFORMS,
  TRACKS,
  inPark,
  isWet,
  parkTrees,
} from './layout.ts'
import { RIDES } from './rides.ts'
import { bumps } from './solid.ts'

type At = { x: number; z: number }
const PERSON_M = 0.3
const TWO_ABREAST_M = 0.65

const trees = (() => {
  const list = parkTrees()
  const cells = new Map<string, Array<At>>()
  for (let i = 0; i < list.length; i += 4) {
    const at = { x: list[i] / 10, z: list[i + 1] / 10 }
    const key = `${Math.round(at.x / 4)} ${Math.round(at.z / 4)}`
    cells.set(key, [...(cells.get(key) ?? []), at])
  }
  return cells
})()
const isInTree = ({ x, z }: At, room: number) =>
  [-1, 0, 1].some((i) =>
    [-1, 0, 1].some((j) =>
      trees
        .get(`${Math.round(x / 4) + i} ${Math.round(z / 4) + j}`)
        ?.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 0.3 + room),
    ),
  )
const isFree = (at: At, room: number) =>
  inPark(at, -room) &&
  !bumps(at, room) &&
  !isInTree(at, room) &&
  !isWet(at, room)

const STEP_M = 0.5
const cellOf = ({ x, z }: At) =>
  [
    Math.round((x - PARK.minX) / STEP_M),
    Math.round((z - PARK.minZ) / STEP_M),
  ] as const
function reachedFrom(start: At, room: number) {
  const key = (i: number, j: number) => i * 4096 + j
  const first = cellOf(start)
  const seen = new Set([key(...first)])
  const edge = [first]
  for (let next = edge.pop(); next; next = edge.pop())
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [i, j] = [next[0] + di, next[1] + dj]
      const at = { x: PARK.minX + i * STEP_M, z: PARK.minZ + j * STEP_M }
      if (seen.has(key(i, j)) || !isFree(at, room)) continue
      seen.add(key(i, j))
      edge.push([i, j])
    }
  return (at: At, within: number) => {
    const [i, j] = cellOf(at)
    const cells = Math.ceil(within / STEP_M)
    for (let di = -cells; di <= cells; di++)
      for (let dj = -cells; dj <= cells; dj++)
        if (
          Math.hypot(di, dj) * STEP_M <= within &&
          seen.has(key(i + di, j + dj))
        )
          return true
    return false
  }
}
const drawn = drawnPark()
const isReachedByTwo = reachedFrom(ARRIVAL, TWO_ABREAST_M)
const isInArea = (
  { x, z }: At,
  one: { x: number; z: number; w: number; d: number },
) => Math.abs(x - one.x) < one.w / 2 && Math.abs(z - one.z) < one.d / 2
const KOLOSS = {
  x: (TRACKS.minX + TRACKS.maxX) / 2,
  z: (TRACKS.minZ + TRACKS.maxZ) / 2,
  w: TRACKS.maxX - TRACKS.minX,
  d: TRACKS.maxZ - TRACKS.minZ,
}
const nearBy = ({ x, z }: At) =>
  `${Math.round(x - MIDDLE.x)}, ${Math.round(z - MIDDLE.z)}`

test('nothing at body height in the park can be walked through', () => {
  assert.ok(BODY.from < 0.5 && drawn.cells.size > 50_000)
  const through = new Set<string>()
  for (const { name, ...at } of drawn.spots())
    if (name !== 'deck' && !isWet(at) && !bumps(at, 0.2))
      through.add(`${name} at ${nearBy(at)}`)
  assert.deepEqual([...through].slice(0, 8), [])
})

test('nothing stops you where there is nothing to see', () => {
  const thin = new Set<string>()
  const SIDES = [
    [0.2, 0],
    [-0.2, 0],
    [0, 0.2],
    [0, -0.2],
  ]
  for (let x = PARK.minX; x < PARK.maxX; x += 0.2)
    for (let z = PARK.minZ; z < PARK.maxZ; z += 0.2) {
      const at = { x, z }
      if (!bumps(at, 0)) continue
      if (SIDES.every(([dx, dz]) => bumps({ x: x + dx, z: z + dz }, 0)))
        continue
      if (
        isWet(at, 0.5) ||
        [NACHTFLUG_WOODS, NACHTFLUG_YARD, KOLOSS].some((one) =>
          isInArea(at, one),
        ) ||
        LAMPS.some((one) => Math.hypot(one.x - x, one.z - z) < 0.4) ||
        Math.hypot(BOARD.x - x, BOARD.z - z) < 1.8 ||
        drawn.near(at, 0.5).length
      )
        continue
      thin.add(nearBy(at))
    }
  assert.deepEqual([...thin], [])
})

const ENTRANCES: Record<string, ReadonlyArray<At>> = {
  freifall: [{ x: CENTRES.freifall.x, z: CENTRES.freifall.z + 4.6 }],
  riesenrad: [{ x: CENTRES.riesenrad.x, z: CENTRES.riesenrad.z - 5.4 }],
  kettenflieger: [
    { x: CENTRES.kettenflieger.x, z: CENTRES.kettenflieger.z - 7.3 },
  ],
  windjammer: [{ x: CENTRES.windjammer.x, z: CENTRES.windjammer.z - 7.4 }],
  karussell: [{ x: CENTRES.karussell.x + 6.2, z: CENTRES.karussell.z }],
}

test('two people side by side can walk from the gate into every ride', () => {
  for (const { id, platforms, exit, groups } of RIDES) {
    for (const at of ENTRANCES[id] ?? platforms)
      assert.ok(
        isReachedByTwo(at, id === 'koloss' ? 3 : 1),
        `no way into ${id}`,
      )
    for (let group = 0; group < groups; group++)
      for (const side of [0, 1] as const) {
        const at = exit({ group, row: 0, side })
        assert.ok(isFree(at, PERSON_M), `${id} lets you off in something`)
        assert.ok(isReachedByTwo(at, 1.5), `no way out of ${id}`)
      }
  }
})

test('two people side by side can walk to every fishing spot', () => {
  for (const { lake, stands } of WATERS as ReadonlyArray<Water>)
    if (lake)
      for (const at of stands)
        assert.ok(isReachedByTwo(at, 1.6), `no way to ${nearBy(at)}`)
})

test('the paths are clear for two', () => {
  const inTheWay = new Set<string>()
  for (const { line, half } of PATHS)
    line.slice(1).forEach(([x, z], i) => {
      const [dx, dz] = [x - line[i][0], z - line[i][1]]
      const long = Math.hypot(dx, dz)
      if (long < 0.01 || !inPark({ x, z }, -1)) return
      const lanes = [0, 0.4, -0.4, 0.8, -0.8].filter(
        (aside) => Math.abs(aside) <= half - TWO_ABREAST_M,
      )
      const isClear = lanes.some((aside) =>
        isFree(
          { x: x - (dz / long) * aside, z: z + (dx / long) * aside },
          TWO_ABREAST_M,
        ),
      )
      if (!isClear) inTheWay.add(nearBy({ x, z }))
    })
  assert.deepEqual([...inTheWay], [])
})

test('a fence you can see stands everywhere the park ends', () => {
  const isReached = reachedFrom(ARRIVAL, PERSON_M)
  const { minX, maxX, minZ, maxZ } = PARK
  for (let x = minX; x < maxX; x += 1)
    for (const z of [minZ, maxZ]) assert.ok(!isReached({ x, z }, 0.5))
  for (let z = minZ; z < maxZ; z += 1)
    for (const x of [minX, maxX]) assert.ok(!isReached({ x, z }, 0.5))
  assert.ok(!isReached(NACHTFLUG_WOODS, 5))
  assert.ok(!isReached(KOLOSS, 5))
  assert.ok(!isReached(CENTRES.riesenrad, 3))
  assert.ok(isReached(PLATFORMS.kalmar, 1))
})
