import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  COIN,
  TRAIN_ARRIVES_MS,
  TRAIN_EVERY_MS,
  railwayLight,
} from '../../../../convex/lib/death.ts'
import {
  COIN_ALONG_TRACK_M,
  TRAIN_LENGTH,
  besideRails,
  onRails,
  onTrack,
  trainFront,
} from './railway.ts'

test('the coin lies on the track', () => {
  const { x, z } = onTrack(COIN_ALONG_TRACK_M)
  assert.ok(Math.hypot(x - COIN.x, z - COIN.z) < 0.5)
})

test('the front is at the coin when the server says so', () => {
  const front = trainFront(TRAIN_EVERY_MS * 3 + TRAIN_ARRIVES_MS)
  assert.ok(Math.abs(front! - COIN_ALONG_TRACK_M) < 0.5)
})

test('the light is red for as long as any of the train is on the coin', () => {
  for (let now = 0; now < TRAIN_EVERY_MS; now += 50) {
    const front = trainFront(now)
    const over =
      front !== null &&
      front >= COIN_ALONG_TRACK_M &&
      front - TRAIN_LENGTH <= COIN_ALONG_TRACK_M
    if (over) assert.equal(railwayLight(now).red, true, `${now}`)
  }
})

test('someone at the coin is on the rails, and jumps off them', () => {
  assert.ok(Math.abs(onRails(COIN)!.metres - COIN_ALONG_TRACK_M) < 0.6)
  for (const z of [COIN.z - 1, COIN.z + 1]) {
    const spot = besideRails({ x: COIN.x, z }, () => true)!
    assert.equal(onRails(spot), null)
    // To the side they were on already.
    assert.equal(spot.z < COIN.z, z < COIN.z)
  }
  const blocked = besideRails(COIN, (_, z) => z < COIN.z)!
  assert.ok(blocked.z < COIN.z)
  assert.equal(onRails({ x: COIN.x, z: COIN.z + 3 }), null)
})
