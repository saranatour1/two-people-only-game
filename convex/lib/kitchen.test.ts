import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOODS } from './catalog.ts'
import { COOKBOOK } from './cooking.ts'
import { isBottled } from './drinks.ts'
import {
  FOOD,
  FOOD_IDS,
  MAX_LOOSE,
  PET_FOOD,
  clear,
  isCaught,
  isSet,
  moved,
  put,
  putAll,
  stockOf,
  bought,
  unpacked,
} from './kitchen.ts'
import type { Kitchen } from './kitchen.ts'

test('a flat that never bought anything has something to cook with', () => {
  const there = FOOD_IDS.filter((id) => stockOf({}, id) > 0)
  assert.ok(!there.some((id) => isBottled(id) || isCaught(id)))
  const ready = COOKBOOK.filter(
    ({ after, needs }) =>
      !after && needs.every((id) => there.some((one) => one === id)),
  )
  assert.ok(ready.length >= 12, String(ready.length))
})

test('everything the supermarket sells goes into some dish', () => {
  const used = new Set(COOKBOOK.flatMap(({ needs }) => needs))
  for (const id of FOOD_IDS) assert.ok(isBottled(id) || used.has(id), id)
})

test('food on the table is no longer in the fridge, and goes back', () => {
  const laid = put({}, 'butter') as Kitchen
  assert.deepEqual(laid.table, ['butter'])
  assert.equal(stockOf(laid, 'butter'), stockOf({}, 'butter') - 1)
  const cleared = clear(laid, 'butter')!
  assert.deepEqual(cleared.table, [])
  assert.equal(stockOf(cleared, 'butter'), stockOf({}, 'butter'))
  assert.equal(clear(cleared, 'butter'), null)
})

test('nothing lands on the table twice, or when there is none', () => {
  assert.equal(typeof put({ table: ['plates'] }, 'plates'), 'string')
  assert.equal(typeof put({ stock: { egg: 0 } }, 'egg'), 'string')
})

test('a full table still has room for the dishes', () => {
  const table = FOOD_IDS.slice(0, MAX_LOOSE)
  assert.equal(typeof put({ table }, FOOD_IDS[MAX_LOOSE]), 'string')
  assert.equal(typeof put({ table }, 'glasses'), 'object')
})

test('a table is set with plates, cutlery and glasses', () => {
  assert.equal(isSet(['plates', 'glasses', 'candle', 'bread']), false)
  assert.equal(isSet(['plates', 'glasses', 'cutlery']), true)
})

test('sealed pet food keeps behind a wooden door, fresh food in the fridge', () => {
  const kept = FOODS.map(({ id }) => [id, PET_FOOD[id]])
  assert.deepEqual(kept, [
    ['kibble', 'cupboard'],
    ['tuna', 'cupboard'],
    ['sardines', 'pantry'],
    ['stew', 'cupboard'],
    ['mousse', 'pantry'],
    ['pate', 'cupboard'],
    ['crickets', 'pantry'],
    ['raw', 'fridge'],
    ['vet', 'cupboard'],
    ['caviar', 'pantry'],
  ])
})

test('pet food moves from the door to the kitchen and back', () => {
  const put = moved({ inventory: { tuna: 2, wand: 1 } }, 'tuna', 2)
  assert.deepEqual(put, {
    inventory: { tuna: 0, wand: 1 },
    away: { tuna: 2 },
  })
  assert.deepEqual(moved(put, 'tuna', -1), {
    inventory: { tuna: 1, wand: 1 },
    away: { tuna: 1 },
  })
})

test('shopping comes in packs, and counts once it is out of the bag', () => {
  const bag = bought(bought({}, ['egg', 'milk']), ['egg'])
  assert.deepEqual(bag.bag, { egg: 12, milk: 1 })
  assert.equal(stockOf(bag, 'egg'), FOOD.egg.start)
  const home = unpacked(bag)
  assert.equal(stockOf(home, 'egg'), FOOD.egg.start + 12)
  assert.equal(stockOf(home, 'milk'), FOOD.milk.start + 1)
  assert.equal(home.bag, undefined)
})

test('an armful goes on the table at once, and what does not fit stays', () => {
  const all = putAll({}, ['plates', 'glasses', 'cutlery'])
  assert.equal(isSet(all.kitchen.table), true)
  assert.deepEqual([all.left, all.why], [[], null])

  const some = putAll({}, ['egg', 'egg', 'bread'])
  assert.deepEqual(some.kitchen.table, ['egg', 'bread'])
  assert.deepEqual(some.left, ['egg'])
  assert.equal(typeof some.why, 'string')
  assert.equal(stockOf(some.kitchen, 'egg'), stockOf({}, 'egg') - 1)
})
