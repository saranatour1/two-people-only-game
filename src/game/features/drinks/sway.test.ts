import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leanAt, slowed, strayAt, tiltAt } from './sway.ts'

const TIMES = Array.from({ length: 600 }, (_, index) => index / 10)
const most = (at: (time: number) => number) =>
  Math.max(...TIMES.map((time) => Math.abs(at(time))))

test('whoever is sober walks straight and at their usual pace', () => {
  assert.equal(slowed(0), 1)
  assert.equal(
    most((time) => strayAt(time, 0)),
    0,
  )
  assert.equal(
    most((time) => leanAt(time, 0).roll),
    0,
  )
  assert.equal(
    most((time) => tiltAt(time, 0)),
    0,
  )
})

test('more drinks make you slower and wobblier', () => {
  assert.ok(slowed(1) < slowed(0.5) && slowed(0.5) < 1)
  assert.ok(slowed(1) > 0.4)
  for (const wobble of [
    strayAt,
    tiltAt,
    (time: number, share: number) => leanAt(time, share).roll,
  ])
    assert.ok(
      most((time) => wobble(time, 1)) > most((time) => wobble(time, 0.25)) * 3,
    )
})

test('even then you get where you want to go, and the picture stays calm', () => {
  // Less than a quarter turn aside, so every step still goes ahead.
  assert.ok(most((time) => strayAt(time, 1)) < Math.PI / 4)
  assert.ok(most((time) => tiltAt(time, 1)) < 0.035)
  const mean =
    TIMES.reduce((sum, time) => sum + strayAt(time, 1), 0) / TIMES.length
  assert.ok(Math.abs(mean) < 0.05)
})
