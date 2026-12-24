import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RIDES, bendOf, mustStopFor, roll } from './roll.ts'
import type { Hands, Rolling, Surface } from './roll.ts'

const KINDS = ['e-bike', 'e-scooter'] as const
const open = () => false
const parked = (): Rolling => ({ x: 0, z: 0, turn: 0, speed: 0, steer: 0 })

function go(
  kind: (typeof KINDS)[number],
  it: Rolling,
  hands: Partial<Hands>,
  seconds: number,
  {
    blocked = open as (x: number, z: number) => boolean,
    surface = 'street' as Surface,
    stop = false,
    frame = 1 / 60,
  } = {},
) {
  let hardest = 0
  for (let time = 0; time < seconds; time += frame)
    hardest = Math.max(
      hardest,
      roll(
        kind,
        it,
        { gas: 0, wheel: 0, ...hands },
        { surface, stop, blocked },
        frame,
      ),
    )
  return hardest
}

for (const kind of KINDS) {
  const { fastest } = RIDES[kind]

  test(`an ${kind} goes where it points, and slower beside the street`, () => {
    const it = parked()
    go(kind, it, { gas: 1 }, 10)
    assert.ok(it.z > 40 && Math.abs(it.x) < 0.001)
    assert.ok(it.speed > fastest.street * 0.95 && it.speed <= fastest.street)
    go(kind, it, { gas: 1 }, 4, { surface: 'beside' })
    assert.ok(it.speed <= fastest.beside + 0.01)
  })

  test(`an ${kind} goes left with the left key`, () => {
    const it = parked()
    go(kind, it, { gas: 1 }, 3)
    go(kind, it, { gas: 1, wheel: -1 }, 0.5)
    // Facing south, left is east.
    assert.ok(it.x > 0 && it.turn > 0 && it.steer > 0)
  })

  test(`no bend throws anybody off an ${kind}`, () => {
    const it = parked()
    for (let i = 0; i < 600; i++) {
      go(kind, it, { gas: 1, wheel: 1 }, 1 / 60)
      assert.ok(it.speed ** 2 * Math.abs(bendOf(kind, it.steer)) < 6.5)
    }
  })

  test(`an ${kind} stops before somebody who stands in the way`, () => {
    const it = parked()
    const somebody = { x: 0.2, z: 40 }
    for (let i = 0; i < 1_200; i++) {
      const stop = mustStopFor(kind, it, [somebody], 1)
      go(kind, it, { gas: 1 }, 1 / 60, { stop })
    }
    assert.equal(it.speed, 0)
    assert.ok(it.z + RIDES[kind].long < somebody.z - 0.2)
    assert.ok(it.z > 35)
  })

  test(`an ${kind} does not go through a wall`, () => {
    for (const frame of [1 / 144, 1 / 60, 1 / 8]) {
      const it = parked()
      const hard = go(kind, it, { gas: 1 }, 6, {
        blocked: (_, z) => z > 20,
        frame,
      })
      assert.ok(hard > 3)
      assert.ok(it.z + RIDES[kind].long <= 20.5, `${it.z}`)
    }
  })

  test(`you turn an ${kind} round where you stand at a wall`, () => {
    const it = { ...parked(), z: 20 - RIDES[kind].long }
    go(kind, it, { gas: 1, wheel: 1 }, 4, { blocked: (_, z) => z > 20 })
    assert.ok(it.z < 18, `${it.z}`)
  })
}
