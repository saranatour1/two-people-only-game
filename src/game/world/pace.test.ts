import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HARDLY_MOVING_S, MOVING_S, isDue, strain } from './pace.ts'

/** How many times it is drawn in a second, on a screen with that many frames. */
function drawn(frames: number, every: number) {
  let [since, count] = [0, 0]
  for (let frame = 0; frame < frames; frame++) {
    since += 1 / frames
    if (!isDue(since, every)) continue
    since = 0
    count++
  }
  return count
}

test('what hardly moves is drawn 30 times a second on any screen', () => {
  for (const frames of [60, 90, 120])
    assert.equal(drawn(frames, HARDLY_MOVING_S), 30)
})

test('fast screens get every other picture, and slower ones all of them', () => {
  for (const frames of [60, 75, 90, 100])
    assert.equal(drawn(frames, MOVING_S), frames)
  assert.equal(drawn(120, MOVING_S), 60)
  assert.equal(drawn(144, MOVING_S), 72)
})

test('what moves is drawn on every frame', () => {
  for (const frames of [30, 60, 120]) assert.equal(drawn(frames, 0), frames)
})

test('one slow frame means nothing, and a second and a half of them does', () => {
  const isTooMuch = strain()
  const play = (frames: number, delta: number) =>
    Array.from({ length: frames }, () => isTooMuch(delta)).filter(Boolean)
      .length
  assert.equal(play(44, 0.04), 0)
  assert.equal(play(1, 0.016), 0)
  assert.equal(play(44, 0.04), 0)
  assert.equal(play(1, 0.04), 1)
  assert.equal(play(44, 0.04), 0)
})
