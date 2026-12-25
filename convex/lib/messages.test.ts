import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AT_ONCE_MS, MOST_AT_ONCE, waitSeconds } from './messages.ts'

const NOW = 1_000_000
const sent = (count: number, ago: number) =>
  Array.from({ length: count }, () => NOW - ago)

test('lets people write several messages in a row', () => {
  assert.equal(waitSeconds([], NOW), 0)
  assert.equal(waitSeconds(sent(MOST_AT_ONCE - 1, 0), NOW), 0)
})

test('asks for a break after too many, until the oldest is long ago', () => {
  assert.equal(waitSeconds(sent(MOST_AT_ONCE, 0), NOW), AT_ONCE_MS / 1_000)
  assert.equal(waitSeconds(sent(MOST_AT_ONCE, AT_ONCE_MS - 1), NOW), 1)
  assert.equal(waitSeconds(sent(MOST_AT_ONCE, AT_ONCE_MS), NOW), 0)
})
