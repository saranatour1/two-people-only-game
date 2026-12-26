import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DRINKS_MS,
  EMPTIES,
  HOLDS_MS,
  NEXT_DRINK_EVERY_MS,
  drinkOf,
} from '../lib/empties.ts'
import { FOLK } from '../lib/people.ts'

const START = 1_798_000_000_000
const everySecond = Array.from(
  { length: NEXT_DRINK_EVERY_MS / 1000 },
  (_, second) => START + second * 1000,
)

test('everybody but grandma drinks something', () => {
  assert.deepEqual(
    Object.keys(EMPTIES).toSorted(),
    Object.keys(FOLK)
      .filter((id) => id !== 'grandma')
      .toSorted(),
  )
  assert.equal(drinkOf('grandma', START), null)
  assert.equal(drinkOf('constructor', START), null)
})

test('they drink up before they give it away', () => {
  for (const id of Object.keys(EMPTIES)) {
    const seen = everySecond.map((now) => drinkOf(id, now))
    const full = seen.filter((one) => one && !one.isEmpty).length
    const empty = seen.filter((one) => one?.isEmpty).length
    assert.equal(full, DRINKS_MS / 1000)
    assert.equal(empty, (HOLDS_MS - DRINKS_MS) / 1000)
  }
})

test('somebody always has an empty one, and never all of them', () => {
  for (const now of everySecond) {
    const many = Object.keys(EMPTIES).filter(
      (id) => drinkOf(id, now)?.isEmpty,
    ).length
    assert.ok(many >= 3 && many <= 7, `${many} at once`)
  }
})

test('a taken one is gone, and the next one is not', () => {
  const now = everySecond.find((at) => drinkOf('baker', at)?.isEmpty)!
  const { round } = drinkOf('baker', now)!
  assert.equal(drinkOf('baker', now, round), null)
  assert.equal(
    drinkOf('baker', now + NEXT_DRINK_EVERY_MS, round)?.round,
    round + 1,
  )
})
