import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  EVENT_GAP_MS,
  LOOK_AGAIN_MS,
  nextEventTime,
  timeSomebodyIsFree,
} from '../lib/events.ts'

const now = 1_000_000
test('the next one is a few minutes away', () => {
  assert.equal(nextEventTime(now, 0), now + EVENT_GAP_MS.min)
  assert.equal(nextEventTime(now, 1), now + EVENT_GAP_MS.max)
})

test('an event waits for the first one who is done', () => {
  const atWork = { state: 'work', until: now + 600_000 } as const
  const inJail = { state: 'jail', until: now + 200_000 } as const
  assert.equal(timeSomebodyIsFree([atWork, inJail], now, 0), now + 200_000)
  assert.equal(
    timeSomebodyIsFree([atWork, inJail], now, 1),
    now + 200_000 + LOOK_AGAIN_MS.soon,
  )
})

test('an event looks at sleepers less often, and soon at someone on the floor', () => {
  const asleep = { state: 'asleep', until: null } as const
  const down = { state: 'down', until: null } as const
  assert.equal(
    timeSomebodyIsFree([asleep], now, 0),
    now + LOOK_AGAIN_MS.whileAsleep,
  )
  assert.equal(timeSomebodyIsFree([asleep, down], now, 0.5), now + 30_000)
})

test('an event never waits for a moment that has passed', () => {
  const late = { state: 'work', until: now - 5 } as const
  assert.equal(timeSomebodyIsFree([late], now, 0), now)
})
