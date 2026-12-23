import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as animals from './animals.ts'
import * as doors from './doors.ts'
import type { Dice } from './shape.ts'

const RATE = 44_100
/** The same throws every time. */
function loaded(): Dice {
  let seed = 7
  return () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0
    return seed / 2 ** 32
  }
}
const { PURR_SECONDS, ...voices } = animals

for (const [name, make] of Object.entries({ ...voices, ...doors }))
  test(`${name} can be heard, is not too loud and does not click`, () => {
    const samples = make(RATE, loaded())
    const peak = samples.reduce((most, one) => Math.max(most, Math.abs(one)), 0)
    assert.ok(peak > 0.15 && peak < 0.95, `peak ${peak}`)
    assert.equal(Math.abs(samples[0]), 0)
    assert.equal(Math.abs(samples[samples.length - 1]), 0)
  })

/** How strongly a sound has one pitch in it, between two moments. */
function strengthAt(samples: Float32Array, pitch: number) {
  let across = 0
  let along = 0
  samples.forEach((sample, index) => {
    const turn = (2 * Math.PI * pitch * index) / RATE
    across += sample * Math.sin(turn)
    along += sample * Math.cos(turn)
  })
  return Math.hypot(across, along)
}

test('a purr flutters about 25 times a second', () => {
  const samples = animals.purr(RATE, loaded())
  assert.equal(samples.length, Math.ceil(PURR_SECONDS * RATE))
  // Only how loud it is, on the first breath out.
  const loudness = samples.slice(0, 0.95 * RATE).map((one) => Math.abs(one))
  const near = (from: number, to: number) => {
    let most = 0
    for (let pitch = from; pitch <= to; pitch += 0.5)
      most = Math.max(most, strengthAt(loudness, pitch))
    return most
  }
  assert.ok(near(24, 29) > 2 * near(10, 20))
})
