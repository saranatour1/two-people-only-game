import assert from 'node:assert/strict'
import { test } from 'node:test'
import { REACH_PX, pushed } from './stick.ts'

test('a resting thumb does not walk', () => {
  const { right, up, runs } = pushed(5, -5)
  assert.deepEqual({ right, up, runs }, { right: 0, up: 0, runs: false })
  assert.deepEqual(pushed(0, 0).knob, { x: 0, y: 0 })
})

test('up on the glass walks away from you', () => {
  const { right, up } = pushed(0, -REACH_PX)
  assert.equal(right, 0)
  assert.equal(up, 1)
})

test('the knob stays in its ring, and pulling well past it runs', () => {
  const near = pushed(REACH_PX, 0)
  const far = pushed(REACH_PX * 3, 0)
  assert.deepEqual(near.knob, far.knob)
  assert.equal(near.runs, false)
  assert.equal(far.runs, true)
})
