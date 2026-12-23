import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAZY, isDue } from './pace.ts'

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
  for (const frames of [60, 90, 120]) assert.equal(drawn(frames, LAZY), 30)
})

test('what moves is drawn on every frame', () => {
  for (const frames of [30, 60, 120]) assert.equal(drawn(frames, 0), frames)
})
