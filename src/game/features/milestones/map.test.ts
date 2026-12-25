import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MILESTONES } from '../../../../convex/lib/milestones.ts'
import { layOut, pathThrough } from './map.ts'

test('every milestone has a place on the map, at any width', () => {
  for (const width of [280, 350, 640, 920]) {
    const { stops, spot, height, regions } = layOut(MILESTONES, width)
    assert.deepEqual(
      stops.map(({ id }) => id).sort(),
      MILESTONES.map(({ id }) => id).sort(),
    )
    for (const { x, y } of stops) {
      assert.ok(x - spot / 2 >= 0 && x + spot / 2 <= width)
      assert.ok(y - spot / 2 >= 0 && y + spot / 2 <= height)
    }
    assert.equal(regions.at(-1)?.bottom, height)
  }
})

test('no two places overlap', () => {
  for (const width of [280, 350, 640, 920]) {
    const { stops, spot } = layOut(MILESTONES, width)
    stops.forEach((one, index) =>
      stops
        .slice(index + 1)
        .forEach((two) =>
          assert.ok(
            Math.abs(one.x - two.x) >= spot || Math.abs(one.y - two.y) >= spot,
          ),
        ),
    )
  }
})

test('the path visits every place', () => {
  const { stops } = layOut(MILESTONES, 350)
  assert.equal(pathThrough(stops, 350).split('C').length, stops.length)
})
