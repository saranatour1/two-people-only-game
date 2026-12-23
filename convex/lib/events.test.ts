import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EVENT_GAP_MS, eventStep, nextEventTime } from './events.ts'

const now = 1_000_000
const due = { nextEventAt: now, wasEmpty: false, free: true, now }

test('an event happens once it is time', () => {
  assert.equal(eventStep(due), 'happen')
  assert.equal(eventStep({ ...due, nextEventAt: now + 1 }), 'wait')
})

test('never at the first check-in, or on coming back to an empty flat', () => {
  assert.equal(eventStep({ ...due, nextEventAt: undefined }), 'postpone')
  assert.equal(
    eventStep({ ...due, nextEventAt: 1, wasEmpty: true }),
    'postpone',
  )
})

test('never to someone who is not free', () => {
  assert.equal(eventStep({ ...due, free: false }), 'wait')
})

test('the next one is a few minutes away', () => {
  assert.equal(nextEventTime(now, 0), now + EVENT_GAP_MS.min)
  assert.equal(nextEventTime(now, 1), now + EVENT_GAP_MS.max)
})
