import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  PHONE_OFFER_LASTS_MS,
  ERRANDS,
  errandOf,
  isErrandPlace,
  isOpen,
} from './errands.ts'
import { FOLK } from './people.ts'

const now = 1_798_000_000_000

test('every errand starts with somebody and ends somewhere', () => {
  assert.equal(new Set(ERRANDS.map(({ id }) => id)).size, ERRANDS.length)
  for (const { id, from, to, at, there, pay } of ERRANDS) {
    assert.ok(Object.hasOwn(FOLK, from), id)
    assert.ok(isErrandPlace(to) || Object.hasOwn(FOLK, to), id)
    // Only something that was fetched can go to whoever asked for it.
    assert.equal(from === to, at !== undefined, id)
    // Nobody is there to say thank you.
    assert.equal(isErrandPlace(to), there !== undefined, id)
    assert.ok(Number.isInteger(pay) && pay > 0, id)
  }
})

test('no person is mistaken for a place', () => {
  for (const id of Object.keys(FOLK)) assert.ok(!isErrandPlace(id))
  assert.ok(!isErrandPlace('constructor'))
})

test('everybody has something to do, and then something else', () => {
  for (const id of Object.keys(FOLK)) {
    const wanted = new Set(
      Array.from(
        { length: 6 },
        (_, index) => errandOf(id, now + index * 10 * 60_000)?.id,
      ),
    )
    assert.ok(wanted.size > 1, id)
    assert.ok(!wanted.has(undefined), id)
  }
  assert.equal(errandOf('nobody', now), undefined)
})

test('a favour that a flat stored before there were several is still known', () => {
  for (const id of Object.keys(FOLK))
    assert.equal(ERRANDS.find((errand) => errand.id === id)?.from, id)
})

test('an offer does not wait forever', () => {
  assert.ok(isOpen({ at: now }, now + PHONE_OFFER_LASTS_MS - 1))
  assert.ok(!isOpen({ at: now }, now + PHONE_OFFER_LASTS_MS))
})
