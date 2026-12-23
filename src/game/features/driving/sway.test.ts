import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newSway, rock, swayed } from './sway.ts'

const SMOOTH = { rough: 0, metres: 0 }

/** Goes on for some seconds, with the speed and the turn at each moment. */
function drive(
  seconds: number,
  at: (time: number) => { speed: number; turn: number },
  sway = newSway(),
  frame = 1 / 60,
) {
  for (let time = 0; time < seconds; time += frame)
    rock(sway, at(time), SMOOTH, frame)
  return sway
}

test('straight on at one speed, it sits level', () => {
  const { roll, pitch, heave } = drive(3, () => ({ speed: 12, turn: 1 }))
  assert.deepEqual([roll, pitch, heave], [0, 0, 0])
})

test('a bend to the left lifts the left side, and one to the right the other', () => {
  const left = drive(3, (time) => ({ speed: 8, turn: time * 0.6 }))
  const right = drive(3, (time) => ({ speed: 8, turn: -time * 0.6 }))
  assert.ok(left.roll > 0.04 && left.roll < 0.1, `${left.roll}`)
  assert.ok(Math.abs(left.roll + right.roll) < 1e-6)
})

test('braking pushes the nose down, and then it comes to rest', () => {
  const braking = (time: number) => ({
    speed: Math.max(0, 12 - time * 9),
    turn: 0,
  })
  const sway = drive(1, braking)
  assert.ok(sway.pitch > 0.03, `${sway.pitch}`)
  drive(3, () => ({ speed: 0, turn: 0 }), sway)
  assert.ok(Math.abs(sway.pitch) < 0.001)
})

test('a wall does not tip it over, not even on a slow computer', () => {
  const sway = newSway()
  let most = 0
  for (let i = 0; i < 40; i++) {
    rock(sway, { speed: i < 10 ? 13.9 : -1, turn: 0 }, SMOOTH, 0.1)
    most = Math.max(most, Math.abs(sway.pitch))
  }
  assert.ok(most > 0.01 && most < 0.1, `${most}`)
})

test('it does not spin when it turns past north', () => {
  const sway = drive(1, (time) => ({
    speed: 10,
    turn: time < 0.5 ? 3.14 : -3.14,
  }))
  assert.ok(Math.abs(sway.roll) < 0.02)
})

test('points of the body move with it, like three turns them', () => {
  const level = { roll: 0, pitch: 0, heave: 0 }
  assert.deepEqual(swayed(level, [0.4, 1, -0.2]), [0.4, 1, -0.2])
  const [, left] = swayed({ ...level, roll: 0.1 }, [0.4, 0.4, 0])
  const [, right] = swayed({ ...level, roll: 0.1 }, [-0.4, 0.4, 0])
  assert.ok(left > right)
  const [, nose] = swayed({ ...level, pitch: 0.1 }, [0, 0.4, 2])
  assert.ok(nose < 0.4)
})
