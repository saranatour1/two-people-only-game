import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FLAT_LEVEL } from '../../world/levels.ts'
import { isFree as isFreeIn } from '../../world/path.ts'
import { HELPER, WASHER_STANDS } from '../bath/places.ts'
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

/** Where nobody can stand in the flat, as `canStand` says it in the game. */
const isFree = (x: number, z: number) => isFreeIn(FLAT_LEVEL, { x, z }, THICK)
const THICK = 0.24
/** The head, the feet, and what is in front of them, measured on a body. */
const BODY = [-0.68, 0, 0.38].flatMap((along) =>
  [0, 0.18].map((ahead) => ({ along, ahead })),
)
const lies = ({ x, z, turn }: { x: number; z: number; turn: number }) =>
  BODY.every(({ along, ahead }) =>
    isFree(
      x + Math.cos(turn) * along + Math.sin(turn) * ahead,
      z - Math.sin(turn) * along + Math.cos(turn) * ahead,
    ),
  )

test('nobody falls into the bathtub, from either place beside it', () => {
  for (const stands of [WASHER_STANDS, HELPER]) {
    assert.ok(!lies(stands))
    const falls = roomToFall(stands, isFree)
    assert.ok(lies(falls), JSON.stringify(falls))
    // They stagger, and do not fly.
    assert.ok(Math.hypot(falls.x - stands.x, falls.z - stands.z) < 0.61)
  }
})

test('whoever has room falls where they stand', () => {
  const stands = { x: 0, z: 0, turn: 0.3 }
  assert.deepEqual(
    roomToFall(stands, () => true),
    stands,
  )
  assert.deepEqual(
    roomToFall(stands, () => false),
    stands,
  )
})
