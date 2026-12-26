import assert from 'node:assert/strict'
import { test } from 'node:test'
import { goingFrom, speedsFrom } from '../lib/speed.ts'

const back = (
  turn: number,
  going: { at: number; x: number; z: number; turn: number },
) =>
  goingFrom(
    turn,
    speedsFrom(turn, going).map((speed) => ({
      ...speed,
      measuredAt: going.at,
    })),
  )

test('walking ahead needs one speed and no direction', () => {
  const [ahead, sideways, turning] = speedsFrom(Math.PI / 2, {
    ...{ at: 5, x: 2.3, z: 0, turn: 0 },
  })
  assert.equal(ahead.amount, 2.3)
  assert.ok(Math.abs(sideways.amount) < 0.001)
  assert.equal(turning.amount, 0)
})

test('hops backwards, slides along walls and curves come back the same', () => {
  for (const going of [
    { at: 1, x: -3, z: 0, turn: 0 },
    { at: 2, x: 1.25, z: -2.04, turn: 0 },
    { at: 3, x: 0.5, z: 4.2, turn: 1.5 },
    { at: 4, x: 0, z: 0, turn: 0 },
  ])
    for (const turn of [0, 0.7, 1.57, 3.14, -2.2]) {
      const { x, z, ...rest } = back(turn, going)!
      assert.deepEqual({ x: x + 0, z: z + 0, ...rest }, going)
    }
})

test('somebody whose browser said no speed has none', () => {
  assert.equal(goingFrom(1, []), null)
})
