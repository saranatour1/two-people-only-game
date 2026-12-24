import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as calls from './calls.ts'
import * as doors from './doors.ts'
import type { Dice } from './shape.ts'

const { SLIDING_SECONDS: _, ...makes } = doors
const RATE = 44_100
/** The same throws every time. */
function loaded(): Dice {
  let seed = 7
  return () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0
    return seed / 2 ** 32
  }
}

for (const [name, make] of Object.entries({ ...makes, ...calls }))
  test(`${name} can be heard, is not too loud and does not click`, () => {
    const samples = make(RATE, loaded())
    const peak = samples.reduce((most, one) => Math.max(most, Math.abs(one)), 0)
    assert.ok(peak > 0.15 && peak < 0.95, `peak ${peak}`)
    assert.equal(Math.abs(samples[0]), 0)
    assert.equal(Math.abs(samples[samples.length - 1]), 0)
  })
