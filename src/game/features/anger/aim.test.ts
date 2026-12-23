import assert from 'node:assert/strict'
import { test } from 'node:test'
import { landing } from './aim.ts'

const free = () => false
const me = { x: 0, z: 0, turn: 0 }

test('a pillow always lands short of the partner', () => {
  const at = landing(me, { x: 4, z: 0 }, free)
  assert.ok(at.x > 2.5 && at.x < 3.5)
  assert.equal(at.z, 0)
  assert.deepEqual(landing(me, { x: 0.3, z: 0 }, free), { x: 0, z: 0 })
})

test('it lands in front of furniture, not in it', () => {
  const at = landing(me, { x: 4, z: 0 }, (x) => x > 1.5)
  assert.ok(at.x > 1 && at.x <= 1.5)
})

test('with nobody there it flies ahead', () => {
  assert.ok(landing(me, null, free).z > 2)
})
