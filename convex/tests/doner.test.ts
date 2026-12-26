import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  WITH_EVERYTHING,
  TOO_FULL_FOR_MS,
  SHOPS,
  STAMPS_FOR_FREE_ONE,
  ATE_TOGETHER_WITHIN_MS,
  WARM_MS,
  msUntilHungry,
  isFree,
  isTogether,
  isWarm,
  priceOf,
  remarkOnOrder,
  stampsAfter,
  withoutDoubleSauces,
  verdictOnMeal,
} from '../lib/doner.ts'

const now = 1_800_000_000_000

test('the price depends on the bread and the extra', () => {
  assert.equal(priceOf(WITH_EVERYTHING), 7)
  assert.equal(priceOf({ ...WITH_EVERYTHING, bread: 'wrap', extra: true }), 9)
  assert.equal(priceOf({ ...WITH_EVERYTHING, bread: 'box' }), 6)
})

test('ten stamps make one free, and the card starts over', () => {
  let stamps: number | undefined
  let free = 0
  for (let bought = 0; bought < 2 * (STAMPS_FOR_FREE_ONE + 1); bought++) {
    if (isFree(stamps)) free++
    stamps = stampsAfter(stamps)
  }
  assert.equal(free, 2)
  assert.equal(stamps, 0)
})

test('it gets cold, and people stay full for a while', () => {
  assert.ok(isWarm({ madeAt: now }, now + WARM_MS - 1))
  assert.ok(!isWarm({ madeAt: now }, now + WARM_MS))
  assert.equal(msUntilHungry(undefined, now), 0)
  assert.equal(msUntilHungry({ at: now }, now), TOO_FULL_FOR_MS)
  assert.equal(msUntilHungry({ at: now }, now + TOO_FULL_FOR_MS + 1), 0)
})

test('only a meal at the same time is a meal together', () => {
  assert.ok(isTogether({ at: now }, now + ATE_TOGETHER_WITHIN_MS - 1))
  assert.ok(!isTogether({ at: now }, now + ATE_TOGETHER_WITHIN_MS))
  assert.ok(!isTogether(undefined, now))
})

test('the same sauce twice is one sauce', () => {
  const { sauces } = withoutDoubleSauces({
    ...WITH_EVERYTHING,
    sauces: ['hot', 'herb', 'hot'],
  })
  assert.deepEqual(sauces, ['herb', 'hot'])
})

test('every order gets an answer', () => {
  assert.match(remarkOnOrder(WITH_EVERYTHING), /everything/)
  assert.match(remarkOnOrder({ ...WITH_EVERYTHING, sauces: [] }), /Dry/)
  assert.match(
    remarkOnOrder({ ...WITH_EVERYTHING, sauces: ['garlic'] }),
    /Garlic/,
  )
})

test('garlic only counts when one of you did not have any', () => {
  const anna = (garlic: boolean) => ({ name: 'Anna', garlic })
  const ben = (garlic: boolean | null) => ({ name: 'Ben', garlic })
  assert.match(verdictOnMeal(anna(true), ben(true)), /nobody does/)
  assert.match(verdictOnMeal(anna(false), ben(true)), /Ben smells/)
  assert.match(verdictOnMeal(anna(true), ben(false)), /Anna smells/)
  assert.match(verdictOnMeal(anna(true), ben(null)), /Ben does not, yet/)
  assert.doesNotMatch(verdictOnMeal(anna(true), null), /Ben/)
})

test('the shops are not on top of each other', () => {
  const all = Object.values(SHOPS)
  assert.equal(new Set(all.map(({ name }) => name)).size, all.length)
  for (const one of all)
    for (const other of all)
      if (one !== other)
        assert.ok(Math.hypot(one.x - other.x, one.z - other.z) > 40)
})
