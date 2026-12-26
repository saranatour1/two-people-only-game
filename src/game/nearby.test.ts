import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nearestTo } from './nearby.ts'

const at = (x: number) => ({ x, z: 0 })
const near = (list: Array<{ x: number; z: number }>) =>
  nearestTo(at(0), list, (one) => one).map(({ x }) => x)

test('only players close enough to see count as nearby, the nearest first', () => {
  assert.deepEqual(near([at(149), at(3), at(-151), at(-20)]), [3, -20, 149])
})

test('a crowd is cut to the nearest eight', () => {
  const crowd = Array.from({ length: 20 }, (_, index) => at(20 - index))
  assert.deepEqual(near(crowd), [1, 2, 3, 4, 5, 6, 7, 8])
})
