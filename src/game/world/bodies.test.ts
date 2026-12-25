import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  PERSON_ROOM_M,
  asBlocks,
  hasGone,
  isAt,
  isTaken,
  roundOthers,
  trail,
} from './bodies.ts'

const CAT = 0.16
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z)

test('whoever walks straight into somebody comes out behind them, untouched', () => {
  const [me, other] = [{}, {}]
  const least = PERSON_ROOM_M + CAT
  for (const off of [0, 0.001, -0.1, 0.3]) {
    let at = { x: -2, z: off }
    let now = 0
    while (at.x < 2 && now < 10_000) {
      now += 16
      isAt(other, { x: 0, z: 0 }, CAT, now)
      const to = { x: at.x + 0.05, z: at.z }
      const next = roundOthers(me, PERSON_ROOM_M, at, to, now)
      assert.ok(apart(next, { x: 0, z: 0 }) > least - 1e-6)
      assert.ok(apart(next, at) < 0.11, 'nobody is thrown about')
      at = next
    }
    assert.ok(at.x >= 2, `stuck at ${at.x}, ${at.z}`)
  }
  hasGone(other)
})

test('two who stand in each other can only move apart', () => {
  const [me, other] = [{}, {}]
  isAt(other, { x: 0, z: 0 }, PERSON_ROOM_M, 0)
  const from = { x: 0.2, z: 0 }
  const closer = roundOthers(me, PERSON_ROOM_M, from, { x: 0.1, z: 0 }, 0)
  assert.ok(apart(closer, { x: 0, z: 0 }) >= 0.2 - 1e-6)
  const away = { x: 0.3, z: 0 }
  assert.deepEqual(roundOthers(me, PERSON_ROOM_M, from, away, 0), away)
  hasGone(other)
})

test('nobody is in their own way, nor in that of one who has left', () => {
  const [me, other] = [{}, {}]
  const here = { x: 0, z: 0 }
  isAt(me, here, PERSON_ROOM_M, 0)
  isAt(other, here, PERSON_ROOM_M, 0)
  assert.equal(asBlocks(me, 0).length, 1)
  assert.ok(isTaken(me, PERSON_ROOM_M, here, 100))
  assert.ok(!isTaken(me, PERSON_ROOM_M, here, 1000))
  hasGone(me)
  hasGone(other)
})

test('one who trails gets there at their own pace, and at once from afar', () => {
  const me = {}
  const from = { x: 0, z: 0 }
  assert.deepEqual(trail(me, CAT, from, { x: 1, z: 0 }, 0.25, 0), {
    x: 0.25,
    z: 0,
  })
  assert.deepEqual(trail(me, CAT, from, { x: 9, z: 0 }, 0.25, 0), {
    x: 9,
    z: 0,
  })
})

test('nobody walks around somebody whose position is broken', () => {
  const [me, other] = [{}, {}]
  isAt(other, { x: NaN, z: NaN }, PERSON_ROOM_M, 0)
  const to = { x: 0.1, z: 0 }
  assert.deepEqual(roundOthers(me, PERSON_ROOM_M, { x: 0, z: 0 }, to, 0), to)
})
