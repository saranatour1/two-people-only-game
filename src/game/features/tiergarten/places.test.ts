import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BENCHES, benchAt } from '../../../../convex/lib/tiergarten.ts'
import { SITTERS, STROLLS, SWIMMERS, afloat, whereabouts } from './herds.ts'
import {
  AREA,
  ARRIVAL,
  BLOCKS,
  BOULDERS,
  ISLAND,
  PENS,
  POND,
  SEATS,
  SHELTERS,
  gardened,
} from './places.ts'

const RAW = JSON.parse(readFileSync('src/assets/soltau/town.json', 'utf8'))
  .trees as Array<number>
const TRUNKS = (() => {
  const trees = gardened(RAW)
  const found: Array<{ x: number; z: number }> = []
  for (let i = 0; i < trees.length; i += 4) {
    const [x, z] = [trees[i] / 10, trees[i + 1] / 10]
    if (x > AREA.minX && x < AREA.maxX && z > AREA.minZ && z < AREA.maxZ)
      found.push({ x, z })
  }
  return found
})()

const BODY = 0.26
const SHORE = 0.5
function isFree({ x, z }: { x: number; z: number }) {
  const wet =
    ((x - POND.x) / (POND.rx * 1.04 + SHORE)) ** 2 +
      ((z - POND.z) / (POND.rz * 1.04 + SHORE)) ** 2 <
    1
  return (
    !wet &&
    TRUNKS.every((tree) => Math.hypot(tree.x - x, tree.z - z) > 0.6) &&
    BLOCKS.every(
      (block) =>
        Math.abs(x - block.x) >= block.w / 2 + BODY ||
        Math.abs(z - block.z) >= block.d / 2 + BODY,
    )
  )
}

/** Everywhere you get to on foot from the gate, in steps of 20 cm. */
function reached() {
  const STEP = 0.2
  const key = (i: number, j: number) => `${i} ${j}`
  const at = (i: number, j: number) => ({
    x: ARRIVAL.x + i * STEP,
    z: ARRIVAL.z + j * STEP,
  })
  const seen = new Set([key(0, 0)])
  const open: Array<readonly [number, number]> = [[0, 0]]
  while (open.length) {
    const [i, j] = open.pop()!
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = [i + di, j + dj] as const
      const spot = at(...next)
      if (
        seen.has(key(...next)) ||
        spot.x < AREA.minX ||
        spot.x > ARRIVAL.x ||
        spot.z < AREA.minZ ||
        spot.z > AREA.maxZ ||
        !isFree(spot)
      )
        continue
      seen.add(key(...next))
      open.push(next)
    }
  }
  return ({ x, z }: { x: number; z: number }) =>
    seen.has(
      key(
        Math.round((x - ARRIVAL.x) / STEP),
        Math.round((z - ARRIVAL.z) / STEP),
      ),
    )
}

test('you can walk to every bench, and get up from it', () => {
  const canReach = reached()
  for (const seat of SEATS)
    for (const spot of seat.leave)
      assert.ok(
        isFree(spot) && canReach(spot),
        `${seat.id} ${spot.x} ${spot.z}`,
      )
})

test('nobody gets into an enclosure or onto the pond', () => {
  const canReach = reached()
  for (const pen of PENS)
    assert.ok(
      !canReach({
        x: (pen.minX + pen.maxX) / 2,
        z: (pen.minZ + pen.maxZ) / 2,
      }),
      pen.id,
    )
  assert.ok(!canReach(POND))
})

test('every seat is on its own bench, and no two are the same', () => {
  for (const seat of SEATS)
    assert.equal(seat.group, `tiergarten-${benchAt(seat)?.id}`)
  assert.equal(new Set(SEATS.map(({ id }) => id)).size, BENCHES.length * 2)
  for (const one of SEATS)
    for (const other of SEATS)
      assert.ok(
        one === other || Math.hypot(one.x - other.x, one.z - other.z) > 0.6,
      )
})

/** Half of how much room they need, from side to side. */
const HALF = {
  'red-deer': 0.6,
  'wild-boar': 0.4,
  alpaca: 0.45,
  'brown-bear': 0.65,
  otter: 0.25,
}
const day = Array.from({ length: 1200 }, (_, index) => index * 0.9)

test('the animals stay off fences, trees and stones', () => {
  for (const stroll of STROLLS) {
    const { species } = stroll
    if (!(species in HALF)) assert.fail(species)
    const half = HALF[species as keyof typeof HALF] * stroll.size
    for (const time of day) {
      const { x, z } = whereabouts(stroll, time)
      const told = `${species} at ${x.toFixed(1)} ${z.toFixed(1)}`
      if (species === 'otter') {
        const from =
          ((x - ISLAND.x) / ISLAND.rx) ** 2 + ((z - ISLAND.z) / ISLAND.rz) ** 2
        assert.ok(from < 0.75, told)
        continue
      }
      assert.ok(
        PENS.some(
          (pen) =>
            x > pen.minX + half &&
            x < pen.maxX - half &&
            z > pen.minZ + half &&
            z < pen.maxZ - half,
        ),
        told,
      )
      for (const tree of TRUNKS)
        assert.ok(Math.hypot(tree.x - x, tree.z - z) > half + 0.4, told)
      for (const stone of BOULDERS)
        assert.ok(
          Math.hypot(stone.x - x, stone.z - z) > half + stone.size * 0.8,
          told,
        )
      for (const { x: sx, z: sz, w, d } of SHELTERS)
        assert.ok(
          Math.abs(sx - x) > w / 2 + half || Math.abs(sz - z) > d / 2 + half,
          told,
        )
    }
  }
})

test('the animals never walk through each other', () => {
  for (const time of day) {
    const spots = STROLLS.map((stroll) => ({
      stroll,
      ...whereabouts(stroll, time),
    }))
    for (const one of spots)
      for (const other of spots)
        if (one !== other && one.stroll.species === other.stroll.species)
          assert.ok(
            Math.hypot(one.x - other.x, one.z - other.z) >
              (one.stroll.species === 'otter' ? 1.5 : 2),
            `${one.stroll.species} at ${time}`,
          )
  }
})

test('they move smoothly, whatever the time', () => {
  for (const stroll of STROLLS)
    for (let time = 0; time < 400; time += 0.1) {
      const [now, soon] = [
        whereabouts(stroll, time),
        whereabouts(stroll, time + 0.1),
      ]
      assert.ok(
        Math.hypot(soon.x - now.x, soon.z - now.z) < stroll.pace * 0.1 + 0.02,
        `${stroll.species} at ${time}`,
      )
      const by = soon.turn - now.turn
      assert.ok(
        Math.abs(Math.atan2(Math.sin(by), Math.cos(by))) < 0.25,
        `${stroll.species} turns at ${time}`,
      )
    }
})

test('the birds swim on water, not over the stones or the island', () => {
  for (const bird of SWIMMERS)
    for (const time of day) {
      const { x, z } = afloat(bird, time)
      const away = (rx: number, rz: number) =>
        ((x - POND.x) / rx) ** 2 + ((z - POND.z) / rz) ** 2
      assert.ok(away(POND.rx - 0.5, POND.rz - 0.5) < 1, bird.species)
      assert.ok(away(ISLAND.rx + 0.4, ISLAND.rz + 0.4) > 1, bird.species)
    }
})

test('whoever stays put does so inside', () => {
  for (const { x, z, species } of SITTERS)
    assert.ok(
      PENS.some(
        (pen) =>
          x > pen.minX + 0.3 &&
          x < pen.maxX - 0.3 &&
          z > pen.minZ + 0.3 &&
          z < pen.maxZ - 0.3,
      ),
      species,
    )
})

test('the rest of the forest is left alone', () => {
  const trees = gardened(RAW)
  const outside = (all: ReadonlyArray<number>) => {
    let count = 0
    for (let i = 0; i < all.length; i += 4)
      if (
        all[i] / 10 < AREA.minX ||
        all[i] / 10 > AREA.maxX ||
        all[i + 1] / 10 < AREA.minZ ||
        all[i + 1] / 10 > AREA.maxZ
      )
        count++
    return count
  }
  assert.equal(outside(trees), outside(RAW))
  assert.ok(TRUNKS.length > 15, `${TRUNKS.length} trees`)
})
