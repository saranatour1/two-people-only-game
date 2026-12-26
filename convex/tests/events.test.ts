import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EVENT_GAP_MS, nextEventTime } from '../lib/events.ts'

const now = 1_000_000
test('the next one is a few minutes away', () => {
  assert.equal(nextEventTime(now, 0), now + EVENT_GAP_MS.min)
  assert.equal(nextEventTime(now, 1), now + EVENT_GAP_MS.max)
})
