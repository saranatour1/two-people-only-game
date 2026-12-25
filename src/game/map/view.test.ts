import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COARSEST, TILE, levelFor, tilesIn } from './tiles.ts'
import { FRONT_DOOR, JOBS, SIGHTS } from '../outdoors/places.ts'
import { MIDDLE } from '../features/heidepark/layout.ts'
import { PARK, TOWN, inView, keepInside, onPicture, zoomAt } from './view.ts'

const size = { width: 1440, height: 900 }

test('the middle of an area is in the middle of its picture', () => {
  for (const area of [TOWN, PARK]) {
    const { x, z } = area.middle
    const spot = onPicture(area, [x, 0, z])
    assert.ok(Math.abs(spot.x - area.width / 2) < 1e-6)
    assert.ok(Math.abs(spot.y - area.height / 2) < 1e-6)
  }
})

test('every place in town is in the picture', () => {
  for (const { x, z } of [FRONT_DOOR, ...Object.values(JOBS), ...SIGHTS]) {
    const spot = onPicture(TOWN, [x, 10, z])
    assert.ok(spot.x > 0 && spot.x < TOWN.width)
    assert.ok(spot.y > 0 && spot.y < TOWN.height)
  }
  const spot = onPicture(PARK, [MIDDLE.x, 10, MIDDLE.z])
  assert.ok(spot.x > 0 && spot.x < PARK.width)
})

test('what is under the pointer stays there while zooming', () => {
  const view = { left: 900, top: 700, zoom: 0.5 }
  const at = { x: 321, y: 654 }
  const under = { x: 900 + 321 / 0.5, y: 700 + 654 / 0.5 }
  const after = inView(zoomAt(view, 0.8, at), under)
  assert.ok(Math.abs(after.x - at.x) < 1e-6)
  assert.ok(Math.abs(after.y - at.y) < 1e-6)
})

test('nobody can drag or zoom past the edge of the picture', () => {
  const small = keepInside({ left: -50, top: -50, zoom: 0.01 }, TOWN, size)
  assert.equal(small.left, 0)
  assert.equal(small.top, 0)
  assert.ok(TOWN.height * small.zoom >= size.height)
  const far = keepInside({ left: 9e9, top: 9e9, zoom: 9 }, TOWN, size)
  assert.equal(far.zoom, 1)
  assert.equal(far.left, TOWN.width - size.width)
})

test('the parts of the picture cover the view and stay inside it', () => {
  const view = keepInside({ left: 9e9, top: 9e9, zoom: 0.4 }, TOWN, size)
  for (let level = 0; level <= COARSEST; level++) {
    const across = TILE * 2 ** level
    const tiles = tilesIn(view, TOWN, size, level)
    assert.ok(tiles.every(({ column }) => column * across < TOWN.width))
    assert.ok(tiles.every(({ row }) => row * across < TOWN.height))
    assert.ok(tiles[0].column * across <= view.left)
    assert.ok(tiles[0].row * across <= view.top)
    const last = tiles[tiles.length - 1]
    assert.ok((last.column + 1) * across >= TOWN.width)
    assert.ok((last.row + 1) * across >= TOWN.height)
  }
})

test('a closer look takes finer pictures', () => {
  assert.deepEqual([1.3, 0.42, 0.2].map(levelFor), [0, 1, 2])
})
