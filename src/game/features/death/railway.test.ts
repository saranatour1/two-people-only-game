import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  COIN,
  TRAIN_ARRIVES_MS,
  TRAIN_EVERY_MS,
  signal,
} from '../../../../convex/lib/death.ts'
import { COIN_AT, TRAIN_LENGTH, onTrack, trainFront } from './railway.ts'

test('the coin lies on the track', () => {
  const { x, z } = onTrack(COIN_AT)
  assert.ok(Math.hypot(x - COIN.x, z - COIN.z) < 0.5)
})

test('the front is at the coin when the server says so', () => {
  const front = trainFront(TRAIN_EVERY_MS * 3 + TRAIN_ARRIVES_MS)
  assert.ok(Math.abs(front! - COIN_AT) < 0.5)
})

test('the light is red for as long as any of the train is on the coin', () => {
  for (let now = 0; now < TRAIN_EVERY_MS; now += 50) {
    const front = trainFront(now)
    const over =
      front !== null && front >= COIN_AT && front - TRAIN_LENGTH <= COIN_AT
    if (over) assert.equal(signal(now).red, true, `${now}`)
  }
})
