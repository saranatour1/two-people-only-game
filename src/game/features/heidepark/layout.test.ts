import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bumps } from './solid.ts'
import {
  ARRIVAL,
  BLOCKS,
  GATE,
  HUTS,
  LAMPS,
  PARK,
  PATHS,
  RAILWAY,
  STATION,
  TRACKS,
  distanceTo,
  inPark,
  isWet,
  offPath,
  parkTrees,
} from './layout.ts'

const BODY = 0.26
const isFree = (at: { x: number; z: number }) =>
  inPark(at, -BODY) &&
  !isWet(at, 0.3) &&
  !bumps(at, BODY) &&
  BLOCKS.every(
    ({ x, z, w, d }) =>
      Math.abs(at.x - x) >= w / 2 + BODY || Math.abs(at.z - z) >= d / 2 + BODY,
  )

test('you can walk from the gate to the roller coaster', () => {
  const STEP = 0.6
  const goal = { x: STATION.x, z: STATION.z }
  const at = (i: number, j: number) => ({
    x: ARRIVAL.x + i * STEP,
    z: ARRIVAL.z + j * STEP,
  })
  const seen = new Set(['0 0'])
  let edge: Array<readonly [number, number]> = [[0, 0]]
  let isThere = false
  while (edge.length && !isThere) {
    const next: typeof edge = []
    for (const [i, j] of edge)
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const to = [i + di, j + dj] as const
        const key = to.join(' ')
        const spot = at(...to)
        if (seen.has(key) || !isFree(spot)) continue
        seen.add(key)
        next.push(to)
        isThere ||= Math.hypot(spot.x - goal.x, spot.z - goal.z) < 1
      }
    edge = next
  }
  assert.ok(isThere)
})

test('the gate is the only way in from the car park', () => {
  for (let z = PARK.minZ + 1; z < PARK.maxZ - 1; z += 0.5)
    if (Math.abs(z - GATE.z) > GATE.half)
      assert.equal(isFree({ x: GATE.x, z }), false, `a gap at ${z}`)
})

test('paths stay dry', () => {
  for (const { half, line } of PATHS)
    for (const [x, z] of line)
      if (inPark({ x, z }))
        assert.equal(isWet({ x, z }, half - 0.4), false, `at ${x}, ${z}`)
})

test('lamps and huts stand beside the paths, and clear of the railway', () => {
  for (const at of [...LAMPS, ...HUTS]) {
    assert.ok(offPath(at) > 0, `on a path at ${at.x}, ${at.z}`)
    assert.equal(isWet(at, 0.5), false)
    assert.ok(distanceTo(RAILWAY, at, true) > 1.5)
  }
})

test('no tree stands in the way', () => {
  const trees = parkTrees()
  assert.ok(trees.length > 4 * 1000)
  for (let i = 0; i < trees.length; i += 4) {
    const at = { x: trees[i] / 10, z: trees[i + 1] / 10 }
    if (!inPark(at)) continue
    assert.ok(offPath(at) > 1)
    assert.equal(isWet(at, 1), false)
    assert.ok(
      at.x < TRACKS.minX ||
        at.x > TRACKS.maxX ||
        at.z < TRACKS.minZ ||
        at.z > TRACKS.maxZ,
    )
  }
})
