import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bodyAt, footAt, standsFor, wobble } from './gait.ts'

const METRES = [1.6, 2, 2.4]

test('a foot on the ground does not slip', () => {
  for (const metres of METRES) {
    const stands = standsFor(metres)
    const [land, leave] = [footAt(0, metres), footAt(stands * 0.99, metres)]
    // The body went this far in the meantime.
    const passed = stands * 0.99 * metres
    assert.ok(Math.abs(land.ahead - leave.ahead - passed) < 1e-9)
    assert.equal(land.up, 0)
    assert.equal(leave.up, 0)
  }
})

test('feet never jump from one place to another', () => {
  for (const metres of METRES)
    for (let i = 0; i < 400; i++) {
      const [now, next] = [
        footAt(i / 400, metres),
        footAt((i + 1) / 400, metres),
      ]
      assert.ok(Math.abs(next.ahead - now.ahead) < 0.02)
      assert.ok(Math.abs(next.up - now.up) < 0.02)
      assert.ok(Math.abs(next.pitch - now.pitch) < 0.06)
    }
})

test('the body is lowest over a foot, and leans to its side', () => {
  for (const metres of METRES) {
    const left = standsFor(metres) / 2
    assert.deepEqual(bodyAt(left, metres), { bounce: -1, side: 1 })
    const right = bodyAt(left + 0.5, metres)
    assert.ok(Math.abs(right.bounce + 1) < 1e-9)
    assert.ok(Math.abs(right.side + 1) < 1e-9)
  }
})

test('a push wobbles and comes to rest, however slow the computer is', () => {
  for (const seconds of [1 / 144, 1 / 60, 0.1]) {
    const body = { lean: 0, pace: 0 }
    wobble(body, 5, seconds)
    let most = 0
    for (let time = 0; time < 2; time += seconds) {
      wobble(body, 0, seconds)
      most = Math.max(most, Math.abs(body.lean))
    }
    assert.ok(most < 0.4)
    assert.ok(Math.abs(body.lean) < 0.001)
  }
})
