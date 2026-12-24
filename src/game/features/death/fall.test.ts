import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FALL_S, fallAt, isUp, riseAt, roomToFall } from './fall.ts'

test('a body goes down in one go: first the knees, then the rest', () => {
  assert.deepEqual(fallAt(0), { knees: 0, tip: 0, hangs: 0 })
  assert.equal(fallAt(1).knees, 1)
  assert.equal(fallAt(1).tip, 0)
  const end = fallAt(FALL_S)
  assert.ok(Math.abs(end.tip - 1) < 1e-6)
  assert.equal(end.hangs, 0)
  // Someone who comes in later finds them like that.
  assert.ok(Math.abs(fallAt(Infinity).tip - 1) < 1e-6)
})

test('nothing jumps on the way down or up', () => {
  for (const at of [fallAt, riseAt])
    for (let time = 0; time < 3; time += 0.01) {
      const [one, next] = [at(time), at(time + 0.01)]
      assert.ok(Math.abs(one.knees - next.knees) < 0.05, `knees at ${time}`)
      assert.ok(Math.abs(one.tip - next.tip) < 0.05, `tip at ${time}`)
    }
})

test('getting up starts on the floor and ends on both feet', () => {
  assert.equal(riseAt(0).tip, 1)
  assert.equal(riseAt(0).knees, 1)
  assert.ok(isUp(3))
  assert.equal(riseAt(3).tip, 0)
  assert.equal(riseAt(3).knees, 0)
})

test('nobody falls into the furniture if there is room beside it', () => {
  // A wall on their right, so they have to fall along it.
  const isFree = (x: number) => x > -0.4
  const turn = roomToFall({ x: 0, z: 0, turn: 0 }, isFree)
  for (const side of [-0.65, 0.65]) assert.ok(isFree(Math.cos(turn) * side))
  assert.equal(
    roomToFall({ x: 0, z: 0, turn: 0.3 }, () => false),
    0.3,
  )
})
