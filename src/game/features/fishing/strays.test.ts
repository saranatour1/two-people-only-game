import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3 } from 'three'
import {
  CATCH_IDS,
  STRAY_IDS,
  TASK_IDS,
  WATERS,
  catchOf,
  kindOf,
  payDoneTasks,
} from '../../../../convex/lib/fishing.ts'
import { isStray, strayParts } from './strays.ts'

test('every stray has a body, about as long as a fish', () => {
  assert.deepEqual(CATCH_IDS.filter(isStray), STRAY_IDS)
  for (const id of STRAY_IDS.filter(isStray)) {
    const all = new Box3()
    for (const { geometry } of strayParts(id)) {
      geometry.computeBoundingBox()
      all.union(geometry.boundingBox!)
    }
    assert.ok(all.min.x > -0.6 && all.max.x < 0.6, id)
    assert.ok(all.max.x - all.min.x > 0.7, id)
    assert.ok(all.min.y > -0.45 && all.max.y < 0.45, id)
  }
})

test('strays are rare, and still turn up where they live', () => {
  const CASTS = 12_000
  for (const { id: water } of WATERS) {
    const caught = Array.from({ length: CASTS }, (_, index) =>
      catchOf({ by: 'anna', water, power: 0.8, at: index * 400_009 }),
    )
    const share = (suits: (kind: (typeof caught)[number]['kind']) => boolean) =>
      caught.filter(({ kind }) => suits(kind)).length / CASTS
    assert.ok(share(isStray) < 0.03, water)
    for (const id of STRAY_IDS)
      if (kindOf(id).home === water)
        assert.ok(share((kind) => kind === id) > 1 / 200, id)
  }
})

test('no task needs a stray', () => {
  const page = { count: 1, cm: 100, by: 'anna' as never, pet: 'loved' as const }
  const others = CATCH_IDS.filter((id) => !isStray(id))
  const book = Object.fromEntries(others.map((id) => [id, page]))
  book.roach = { ...page, by: 'ben' as never }
  const { done } = payDoneTasks({ book, licences: ['anna' as never] })
  assert.deepEqual(done, TASK_IDS)
})
