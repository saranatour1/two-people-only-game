import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRIVATE, TOWN, waitSeconds } from '../lib/messages.ts'

const NOW = 1_000_000
const sent = (count: number, ago: number) =>
  Array.from({ length: count }, () => NOW - ago)

for (const [place, limits] of Object.entries({ PRIVATE, TOWN })) {
  const { most, withinMs } = limits
  test(`${place}: lets people write several messages in a row`, () => {
    assert.equal(waitSeconds([], NOW, limits), 0)
    assert.equal(waitSeconds(sent(most - 1, 0), NOW, limits), 0)
  })

  test(`${place}: asks for a break after too many, until the oldest is long ago`, () => {
    assert.equal(waitSeconds(sent(most, 0), NOW, limits), withinMs / 1_000)
    assert.equal(waitSeconds(sent(most, withinMs - 1), NOW, limits), 1)
    assert.equal(waitSeconds(sent(most, withinMs), NOW, limits), 0)
  })
}
