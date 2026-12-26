import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { isAlike } from './alike.ts'

const Shelf = () => null
const Board = () => null

test('compares what plain values say', () => {
  assert.ok(isAlike({ at: [1, { x: 2 }] }, { at: [1, { x: 2 }] }))
  assert.ok(isAlike(NaN, NaN))
  assert.ok(!isAlike({ at: [1, 2] }, { at: [1, 2, 3] }))
  assert.ok(!isAlike({ at: 1 }, { at: 1, on: undefined }))
  assert.ok(!isAlike({ at: 1, on: undefined }, { at: 1, off: undefined }))
  assert.ok(!isAlike([], {}))
  assert.ok(!isAlike(null, {}))
})

test('compares elements by type, key and props', () => {
  const shelf = (rows: Array<string>, key?: string) =>
    createElement(Shelf as never, { rows, key } as never)
  assert.ok(isAlike(shelf(['a']), shelf(['a'])))
  assert.ok(!isAlike(shelf(['a']), shelf(['b'])))
  assert.ok(!isAlike(shelf(['a'], 'one'), shelf(['a'], 'two')))
  assert.ok(!isAlike(createElement(Shelf), createElement(Board)))
  assert.ok(!isAlike(createElement(Shelf), false))
})

test('takes functions and other objects for alike only when they are the same', () => {
  const run = () => {}
  assert.ok(isAlike({ run }, { run }))
  assert.ok(!isAlike({ run }, { run: () => {} }))
  assert.ok(!isAlike(new Map([[1, 1]]), new Map([[1, 1]])))
  assert.ok(!isAlike(new Date(1), new Date(1)))
})
