import assert from 'node:assert/strict'
import { test } from 'node:test'
import { atEdge, inPicture } from './edge.ts'
import type { Label } from './edge.ts'

const size = { width: 1440, height: 900 }
const seen = (x: number, y: number, behind = false) => ({ x, y, behind })

test('a place in the picture keeps its label', () => {
  assert.deepEqual(inPicture(seen(700, 400), size), { left: 700, top: 400 })
  assert.equal(inPicture(seen(-900, 500), size), null)
  assert.equal(inPicture(seen(700, 400, true), size), null)
})

test('a place outside waits at the edge and points at it', () => {
  const left = atEdge(seen(-900, 500), size, [])
  assert.deepEqual([left.left, left.side, left.toward], [80, 'left', 180])
  const right = atEdge(seen(3000, 500), size, [])
  assert.deepEqual([right.side, right.toward], ['right', 0])
  const below = atEdge(seen(700, 2000), size, [])
  assert.deepEqual([below.side, below.toward], ['none', 90])
})

test('a place behind the camera never shows in the middle', () => {
  const back = atEdge(seen(700, 600, true), size, [])
  assert.equal(back.top, 810)
  assert.ok(back.toward > 45 && back.toward < 135)
})

test('labels at the same edge do not cover each other or the bars', () => {
  for (const y of [-500, 450, 2000]) {
    const labels: Array<Label> = []
    for (let i = 0; i < 6; i++) labels.push(atEdge(seen(-500, y), size, labels))
    const tops = labels.map(({ top }) => top).sort((a, b) => a - b)
    tops.slice(1).forEach((top, i) => assert.ok(top - tops[i] >= 42))
    assert.ok(tops[0] >= 206 && tops[5] <= 810)
  }
})

test('a waiting label makes room for one in the picture', () => {
  const { top } = atEdge(seen(393, 1100), size, [{ left: 354, top: 810 }])
  assert.equal(top, 766)
})
