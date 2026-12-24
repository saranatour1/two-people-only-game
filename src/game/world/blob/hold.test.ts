import assert from 'node:assert/strict'
import { test } from 'node:test'
import { holdAt } from './hold.ts'

const belly = () => 0.27
const box = { low: 0, high: 0.46, back: 0.23, front: 0.23 }
const tin = { low: 0, high: 0.1, back: 0.12, front: 0.12 }

test('whatever they hold touches the belly and is not in it', () => {
  for (const size of [box, tin])
    assert.equal(holdAt(size, 0.3, belly, 1, 0).load.z - size.back, 0.27)
})

test('a big box hangs low enough to look over it', () => {
  const { load } = holdAt(box, 0.46, belly, 1, 0)
  assert.ok(load.y + box.high < 0.78)
  assert.ok(load.y > 0.2)
  assert.ok(holdAt(tin, 0.27, belly, 1, 0).load.y > load.y)
})

test('something is held at its bottom, wherever its own middle is', () => {
  const raised = { ...tin, low: 0.2, high: 0.3 }
  const [low, high] = [tin, raised].map((size) =>
    holdAt(size, 0.27, belly, 1, 0),
  )
  assert.equal(low.hand.y, high.hand.y)
  assert.ok(Math.abs(low.load.y - high.load.y - 0.2) < 1e-9)
})

test('there is no room below the lap of somebody who sits', () => {
  assert.ok(
    holdAt(box, 0.46, belly, 1, 1).load.y >
      holdAt(box, 0.46, belly, 1, 0).load.y,
  )
})
