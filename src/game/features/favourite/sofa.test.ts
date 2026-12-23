import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sofaView } from './sofa.ts'

/** The two seats with their elbows, and the camera's angle in stage.tsx. */
const SOFA = [1.25, 3.35] as const
const SEES = Math.tan((35 / 2) * (Math.PI / 180))

test('both of you are in the picture, in every window', () => {
  for (const [width, height] of [
    [360, 740],
    [390, 844],
    [640, 900],
    [700, 600],
    [844, 390],
    [1100, 680],
    [1920, 1080],
  ]) {
    const { at, away } = sofaView(width, height)
    const pixels = height / (2 * away * SEES)
    // Seen from the front, so a smaller z is further to the right.
    const right = width / 2 + (at.z - SOFA[0]) * pixels
    const left = width / 2 + (at.z - SOFA[1]) * pixels
    const free = width < 640 ? width : width - 336
    const name = `${width} by ${height}`
    assert.ok(left >= -1, `${name}: cut off on the left`)
    assert.ok(right <= free + 1, `${name}: behind the card`)
  }
})
