import assert from 'node:assert/strict'
import { test } from 'node:test'
import { doing, doingOf } from './doing.ts'

const now = 1_000_000
const later = now + 1

test('nothing stored means free', () => {
  assert.deepEqual(doing(undefined, now), { state: 'free', until: null })
  assert.deepEqual(doing({ deadUntil: null, asleepSince: null }, now), {
    state: 'free',
    until: null,
  })
})

test('dead beats jail beats work beats asleep', () => {
  const asleep = { asleepSince: now - 5 }
  const work = { ...asleep, shiftEndsAt: later }
  const jail = { ...work, jailUntil: later + 1 }
  const dead = { ...jail, deadUntil: later + 2 }
  assert.deepEqual(doing(asleep, now), { state: 'asleep', until: null })
  assert.deepEqual(doing(work, now), { state: 'work', until: later })
  assert.deepEqual(doing(jail, now), { state: 'jail', until: later + 1 })
  assert.deepEqual(doing(dead, now), { state: 'dead', until: later + 2 })
})

test('death, jail and work end by themselves, sleep does not', () => {
  const times = { deadUntil: now, jailUntil: now, shiftEndsAt: now }
  assert.equal(doing(times, now).state, 'free')
  assert.equal(doing(times, now - 1).state, 'dead')
  assert.equal(doing({ ...times, asleepSince: 1 }, now).state, 'asleep')
})

test('the server believes the shift itself, not the copy', () => {
  type User = Parameters<typeof doingOf>[0]
  const _id = 'me' as User['_id']
  const shift = { name: 'Café shift', pay: 90, endsAt: later }
  const copy = { players: { [_id]: { shiftEndsAt: later } } }
  assert.equal(doingOf({ _id, shift }, {}, now).state, 'work')
  assert.equal(doingOf({ _id }, copy, now).state, 'free')
  // Over, but not paid yet.
  assert.equal(doingOf({ _id, shift }, {}, later + 50).state, 'work')
})
