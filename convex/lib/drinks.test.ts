import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BEER_MS,
  ENOUGH,
  afterDrink,
  canDrive,
  drunkOf,
  hadEnough,
  levelOf,
  soberIn,
} from './drinks.ts'
import type { Drinker } from './drinks.ts'

const NOW = 1_800_000_000_000
const beers = (count: number) =>
  Array.from({ length: count }).reduce<Drinker | undefined>(
    (drinker) => afterDrink(drinker, 'beer', NOW),
    undefined,
  )

test('whoever has had nothing is sober', () => {
  assert.equal(drunkOf(undefined, NOW), 0)
  assert.ok(canDrive(undefined, NOW))
  assert.ok(!hadEnough(undefined, NOW))
})

test('every drink makes you more drunk, up to a point', () => {
  const levels = [1, 2, 3, 4].map((count) => drunkOf(beers(count), NOW))
  assert.deepEqual(levels, [0.25, 0.5, 0.75, 1])
  assert.equal(drunkOf(beers(9), NOW), 1)
  assert.ok(!hadEnough(beers(ENOUGH - 1), NOW))
  assert.ok(hadEnough(beers(ENOUGH), NOW))
})

test('it wears off by itself, and never below nothing', () => {
  const two = beers(2)
  assert.equal(levelOf(two, NOW + BEER_MS), 1)
  assert.equal(soberIn(two, NOW + BEER_MS), BEER_MS)
  assert.equal(levelOf(two, NOW + 9 * BEER_MS), 0)
  // A drink later on counts from what is left.
  assert.equal(afterDrink(two, 'wine', NOW + BEER_MS).level, 3)
})

test('a clock that is behind does not make anyone more drunk', () => {
  assert.equal(levelOf(beers(2), NOW - 60_000), 2)
})

test('nobody drives after a beer until most of it is gone', () => {
  assert.ok(!canDrive(beers(1), NOW))
  assert.ok(canDrive(beers(1), NOW + 0.6 * BEER_MS))
})
