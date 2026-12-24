import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOP_SPEEDS } from './drive.ts'
import { IDLE_FIRINGS_PER_S, gearFor, turnsAt } from './gears.ts'

/** Every gear on the way from one speed to another. */
function shifts(from: number, to: number, gear: number) {
  const used = [gear]
  for (let step = 0; step <= 500; step++) {
    gear = gearFor(from + ((to - from) * step) / 500, gear)
    if (gear !== used.at(-1)) used.push(gear)
  }
  return used
}

test('it changes up on the way to top speed, and down again', () => {
  assert.deepEqual(shifts(0, TOP_SPEEDS.street, 0), [0, 1, 2])
  assert.deepEqual(shifts(TOP_SPEEDS.street, 0, 2), [2, 1, 0])
})

test('it does not change back and forth at one speed', () => {
  for (let speed = 0; speed < TOP_SPEEDS.street; speed += 0.05)
    for (const from of [0, 1, 2]) {
      let gear = from
      for (let i = 0; i < 4; i++) gear = gearFor(speed, gear)
      assert.equal(gearFor(speed, gear), gear)
    }
})

test('the engine drops when it changes up, and never races or stalls', () => {
  assert.equal(turnsAt(0, 0), IDLE_FIRINGS_PER_S)
  assert.ok(turnsAt(4.6, 1) < turnsAt(4.6, 0) * 0.7)
  let gear = 0
  for (let speed = 0; speed <= TOP_SPEEDS.street; speed += 0.05) {
    gear = gearFor(speed, gear)
    const turns = turnsAt(speed, gear)
    assert.ok(
      turns >= IDLE_FIRINGS_PER_S && turns < 115,
      `${turns} at ${speed}`,
    )
  }
})

test('it hums along at 30 km/h instead of straining', () => {
  const gear = shifts(0, 30 / 3.6, 0).at(-1)!
  assert.ok(turnsAt(30 / 3.6, gear) < 70)
})
