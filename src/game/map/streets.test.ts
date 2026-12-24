import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GRID, along, waysFrom } from './streets.ts'
import type { Point } from './streets.ts'

const CELLS = 20
const at = (column: number, row: number): Point => [
  GRID.x + column * GRID.metres,
  GRID.z + row * GRID.metres,
]

test('the way goes round a house', () => {
  const costs = new Uint8Array(CELLS ** 2).fill(1)
  for (let row = 0; row < CELLS - 2; row++) costs[row * CELLS + 10] = 60
  const way = waysFrom(costs, at(2, 2), CELLS)(at(18, 2))
  assert.ok(way)
  assert.deepEqual(way[0], at(2, 2))
  assert.deepEqual(way[way.length - 1], at(18, 2))
  assert.ok(way.some(([, z]) => z > at(0, CELLS - 9)[1]))
})

test('there is no way to a place outside the streets', () => {
  const costs = new Uint8Array(CELLS ** 2).fill(1)
  assert.equal(waysFrom(costs, at(2, 2), CELLS)(at(CELLS + 5, 2)), null)
  assert.equal(waysFrom(costs, at(-5, 2), CELLS)(at(2, 2)), null)
})

test('walking keeps an even pace along the way', () => {
  const line: Array<Point> = [
    [0, 0],
    [2, 0],
    [2, 8],
  ]
  assert.deepEqual(along(line, 0), [0, 0])
  assert.deepEqual(along(line, 0.5), [2, 3])
  assert.deepEqual(along(line, 1), [2, 8])
  assert.deepEqual(along([[4, 4]], 0.5), [4, 4])
})
