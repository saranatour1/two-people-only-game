import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBall } from './ball.ts'

const SIZE = { width: 540, height: 540 }
const CELLS = Array.from({ length: 31 }, (_, index) => {
  const left = 32 + (index % 7) * 68
  const top = 166 + Math.floor(index / 7) * 68
  return {
    day: String(index + 1),
    ...{ x: left + 34, y: top + 40, left, top },
    ...{ right: left + 68, bottom: top + 68 },
  }
})

function ballOn(day: string) {
  const days: Array<string> = []
  const ball = createBall(SIZE, CELLS, day, (one) => days.push(one))
  /** Until it lies still, and never for more than ten seconds. */
  const wait = () => {
    for (let frame = 0; frame < 600 && !ball.rests; frame++) {
      ball.pass(1 / 60)
      const { x, y, z } = ball.look()
      assert.ok(x >= 18 && x <= 522 && y >= 18 && y <= 522 && z >= 0)
    }
    assert.ok(ball.rests)
  }
  const isOn = (one: string) => {
    const { x, y } = ball.look()
    const cell = CELLS.find((each) => each.day === one)!
    return Math.hypot(cell.x - x, cell.y - y) < 0.01
  }
  return { ball, days, wait, isOn }
}

test('it rolls to every day from the first, and names only that one', () => {
  for (const { day } of CELLS.slice(1)) {
    const { ball, days, wait, isOn } = ballOn('1')
    ball.send(day)
    wait()
    assert.deepEqual(days, [day])
    assert.ok(isOn(day))
  }
})

test('however it is thrown, it ends in the dimple of the day it names', () => {
  for (let throws = 0; throws < 24; throws++) {
    const { ball, days, wait, isOn } = ballOn('17')
    ball.grab()
    ball.reach(270, 300)
    for (let frame = 0; frame < 20; frame++) ball.pass(1 / 60)
    const angle = (throws / 24) * Math.PI * 2
    ball.drop(Math.cos(angle) * 2500, Math.sin(angle) * 2500)
    wait()
    assert.ok(isOn(days.at(-1) ?? '17'))
  }
})

test('it stays in the hand until somebody lets go', () => {
  const { ball, wait, isOn } = ballOn('17')
  ball.grab()
  ball.send('3')
  for (let frame = 0; frame < 60; frame++) ball.pass(1 / 60)
  assert.ok(ball.held && ball.look().z > 90)
  ball.drop(0, 0)
  wait()
  assert.ok(isOn('17'))
})

test('for less motion it is there at once', () => {
  const { ball, days, isOn } = ballOn('17')
  ball.put('4')
  assert.ok(ball.rests && isOn('4'))
  ball.grab()
  ball.lay()
  assert.ok(ball.rests && isOn('4'))
  assert.deepEqual(days, ['4'])
})
