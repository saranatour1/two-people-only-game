import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STEP, STRAIGHT, lieAt, roll, spotOn } from './roll.ts'

const RADIUS = 9

function seconds(to: { x: number; y: number }) {
  let ball = lieAt({ x: 0, y: 0 })
  for (let steps = 1; steps < 600; steps++) {
    const next = roll(ball, to, RADIUS)
    if (next === ball) return { ball, took: steps * STEP }
    ball = next
  }
  assert.fail('it never lies still')
}

test('the ball ends up exactly where it was sent, and soon', () => {
  for (const to of [
    { x: 24, y: 0 },
    { x: -320, y: 40 },
    { x: 700, y: 500 },
  ]) {
    const { ball, took } = seconds(to)
    assert.deepEqual([ball.x, ball.y], [to.x, to.y])
    assert.ok(took < 1.4, `took ${took} seconds`)
  }
})

test('a ball that lies there stays as it is', () => {
  const ball = lieAt({ x: 5, y: 5 })
  assert.equal(roll(ball, { x: 5, y: 5 }, RADIUS), ball)
})

test('it turns the way it rolls, and stays round', () => {
  let ball = lieAt({ x: 0, y: 0 })
  assert.deepEqual(ball.turned, STRAIGHT)
  while (ball.x < 5) ball = roll(ball, { x: 200, y: 0 }, RADIUS)
  // What was on top has moved to the right, by as much as it rolled.
  const top = spotOn(ball.turned, [0, 0, 1])
  assert.ok(Math.abs(top.x - Math.sin(ball.x / RADIUS)) < 1e-6)
  assert.ok(Math.abs(Math.hypot(top.x, top.y, top.z) - 1) < 1e-9)
})
