import assert from 'node:assert/strict'
import { test } from 'node:test'
import { meet } from '../ui/boxes.ts'
import { placeTag, waitAtEdge } from './pins.ts'
import type { Box } from '../ui/boxes.ts'

const size = { width: 100, height: 36 }
const point = { x: 400, y: 300 }

test('a tag stands to the right of its place while there is room', () => {
  const placed = placeTag(point, size, [])
  assert.deepEqual(placed?.way, { isLeft: false, shift: 0 })
  assert.deepEqual(placed?.box, {
    left: 382,
    top: 282,
    right: 482,
    bottom: 318,
  })
})

test('three tags at the same place do not cover each other', () => {
  const taken: Array<Box> = []
  for (let count = 0; count < 3; count++) {
    const placed = placeTag(point, size, taken)
    assert.ok(placed)
    for (const { left, top, right, bottom } of taken)
      assert.ok(
        placed.box.right <= left ||
          right <= placed.box.left ||
          placed.box.bottom <= top ||
          bottom <= placed.box.top,
      )
    taken.push(placed.box)
  }
})

test('it keeps its side while that is free', () => {
  const before = { isLeft: true, shift: 0 }
  assert.equal(placeTag(point, size, [], before)?.way, before)
})

test('without any room there is no tag', () => {
  const everything = { left: 0, top: 0, right: 900, bottom: 900 }
  assert.equal(placeTag(point, size, [everything]), null)
})

const area = { left: 354, top: 72, right: 1424, bottom: 860 }
const seen = (x: number, y: number, behind = false) => ({ x, y, behind })

test('a place outside waits at the edge and points there', () => {
  const left = waitAtEdge(seen(-900, 500), size, area, [])
  assert.deepEqual([left?.box.left, left?.toward], [area.left, 180])
  const right = waitAtEdge(seen(3000, 500), size, area, [])
  assert.deepEqual([right?.box.right, right?.toward], [area.right, 0])
  const below = waitAtEdge(seen(700, 2000), size, area, [])
  assert.deepEqual([below?.box.bottom, below?.toward], [area.bottom, 90])
})

test('a place behind the camera never waits in the middle', () => {
  const back = waitAtEdge(seen(900, 600, true), size, area, [])
  assert.equal(back?.box.bottom, area.bottom)
})

test('tags at the same edge do not cover each other', () => {
  for (const y of [-500, 450, 2000]) {
    const taken: Array<Box> = []
    for (let count = 0; count < 9; count++) {
      const placed = waitAtEdge(seen(-500, y), size, area, taken)
      assert.ok(placed)
      assert.ok(!taken.some((other) => meet(placed.box, other)))
      assert.ok(placed.box.top >= area.top && placed.box.bottom <= area.bottom)
      taken.push(placed.box)
    }
  }
})
