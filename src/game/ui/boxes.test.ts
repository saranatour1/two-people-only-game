import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dodge } from './boxes.ts'

const size = { width: 1280, height: 680 }
const list = { left: 16, top: 74, right: 316, bottom: 262 }
const pet = { left: 16, top: 16, right: 422, bottom: 64 }
const at = (left: number, top: number) => ({
  left,
  top,
  right: left + 110,
  bottom: top + 40,
})

test('a label with nothing over it stays', () => {
  assert.deepEqual(dodge(at(500, 300), [pet, list], size), { x: 0, y: 0 })
})

test('a label under the list goes below it when that is closest', () => {
  assert.deepEqual(dodge(at(100, 220), [pet, list], size), { x: 0, y: 50 })
})

test('it does not move from one into the other', () => {
  const { x, y } = dodge(at(250, 76), [pet, list], size)
  assert.deepEqual({ x, y }, { x: 74, y: 0 })
})
