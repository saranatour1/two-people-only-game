import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BEER_MS,
  EMPTY_OF,
  ENOUGH,
  afterDrink,
  canDrive,
  drunkOf,
  hadEnough,
  levelOf,
  soberIn,
} from '../lib/drinks.ts'
import type { Drinker } from '../lib/drinks.ts'
import { FOOD } from '../lib/kitchen.ts'
import {
  BOTTLES,
  MAX_BAG,
  cashIn,
  count,
  intoBag,
  withOwnEmpty,
  worth,
} from '../lib/sleep.ts'
import type { Bag } from '../lib/sleep.ts'
import { LEFT_BY_FOOD, PIECES } from '../lib/trash.ts'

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
  assert.equal(afterDrink(two, 'wine', NOW + BEER_MS).level, 3)
})

test('a clock that is behind does not make anyone more drunk', () => {
  assert.equal(levelOf(beers(2), NOW - 60_000), 2)
})

test('nobody drives after a beer until most of it is gone', () => {
  assert.ok(!canDrive(beers(1), NOW))
  assert.ok(canDrive(beers(1), NOW + 0.6 * BEER_MS))
})

test('a beer from the fridge leaves one bottle for the machine', () => {
  let bag: Bag | undefined
  for (let beer = 0; beer < FOOD.beer.pack; beer++)
    bag = withOwnEmpty(bag, EMPTY_OF.beer!)
  assert.deepEqual(bag, { beer: FOOD.beer.pack })
  const { cents, left } = cashIn(bag, {
    change: undefined,
    paid: undefined,
    now: NOW,
  })
  assert.equal(cents, FOOD.beer.pack * BOTTLES.beer.cents)
  assert.equal(count(left), 0)
})

test('nobody earns money by drinking', () => {
  const pack = { beer: FOOD.beer.pack }
  assert.ok(worth(pack) < FOOD.beer.price * 100)
})

test('your own bottle fits in a full bag, and other people’s still do not', () => {
  const full = withOwnEmpty({ can: MAX_BAG }, 'beer')
  assert.deepEqual(full, { can: MAX_BAG, beer: 1 })
  assert.deepEqual(intoBag(full, ['can']), full)
})

test('a bottle goes in the bag or in the trash, never both', () => {
  assert.equal(EMPTY_OF.wine, null)
  assert.equal(PIECES[LEFT_BY_FOOD.wine!.pack!].bin, 'glass')
  const { scrap, pack } = LEFT_BY_FOOD.beer!
  assert.deepEqual([scrap, pack], ['cap', undefined])
})
