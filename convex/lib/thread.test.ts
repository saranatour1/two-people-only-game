import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GenericId } from 'convex/values'
import { afterDeed, worth } from './favourite.ts'
import { COUNTS_AGAIN_MS, countsNow } from './thread.ts'

const ANNA = 'anna' as GenericId<'users'>
const NOW = 1_000_000

test('the next game counts after a while', () => {
  assert.ok(countsNow(undefined, NOW))
  assert.ok(countsNow(null, NOW))
  assert.ok(!countsNow(NOW - 1, NOW))
  assert.ok(countsNow(NOW - COUNTS_AGAIN_MS, NOW))
})

test('a game with the thread is what it wants when it wants to play', () => {
  const after = (kind: 'play' | 'stroke') =>
    afterDeed(
      { met: 1, wish: { kind, from: 0 } },
      { userId: ANNA, deed: 'chased', now: NOW, isFull: false },
      () => 0.5,
    )
  assert.equal(after('play').met, 2)
  assert.equal(after('stroke').met, 1)
})

test('it is worth less than the toy it loves or a box', () => {
  assert.ok(worth('chased', 1) < worth('box', 1))
  assert.ok(worth('chased', 9) < worth('played', 9))
})
