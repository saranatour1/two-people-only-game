import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOLK } from '../../../../convex/lib/people.ts'
import { EGG_SPOTS } from './eggs.ts'
import { ROUTES, whereabouts } from './routes.ts'

test('everyone has somewhere to be', () => {
  assert.deepEqual(
    Object.keys(ROUTES).toSorted(),
    Object.keys(FOLK)
      .filter((id) => id !== 'grandma')
      .toSorted(),
  )
})

test('nobody jumps from one place to another', () => {
  const now = 1_798_000_000
  for (const id of Object.keys(ROUTES)) {
    let last = whereabouts(id, now)!
    for (let s = 0.5; s < 400; s += 0.5) {
      const next = whereabouts(id, now + s)!
      const moved = Math.hypot(next.x - last.x, next.z - last.z)
      assert.ok(moved < 0.7, `${id} moved ${moved} m in half a second`)
      last = next
    }
  }
})

test('they stand still at the ends, and both browsers agree', () => {
  const { path, rest } = ROUTES.baker
  const length = Math.hypot(path[1][0] - path[0][0], path[1][1] - path[0][1])
  const standing = whereabouts('baker', length / 1.25 + rest / 2)!
  assert.equal(standing.speed, 0)
  assert.ok(Math.hypot(standing.x - path[1][0], standing.z - path[1][1]) < 1e-9)
  assert.deepEqual(whereabouts('baker', 12345.6), whereabouts('baker', 12345.6))
})

test('the gardener kneels beside his pumpkin, turned to her', () => {
  const her = EGG_SPOTS.find(({ id }) => id === 'pumpkin')!
  for (let s = 0; s < 200; s += 0.5) {
    const { x, z, turn, does } = whereabouts('gardener', s)!
    const away = Math.hypot(her.x - x, her.z - z)
    // Never inside her, on his way round either.
    assert.ok(away > 0.75, `${away} m from her at ${s}`)
    if (!does) continue
    assert.ok(away < 1)
    assert.ok(Math.abs(x + Math.sin(turn) * away - her.x) < 1e-6)
    assert.ok(Math.abs(z + Math.cos(turn) * away - her.z) < 1e-6)
  }
})
