import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DISH_IDS, FOOD_IDS } from '../../../../convex/lib/kitchen.ts'
import { onTray } from './armful.ts'
import { MAX_ARMFUL, armfulOf, itemOf, thingIn, thingsIn } from './items.ts'

test('an armful is one item, and comes apart again', () => {
  const things = ['plates', 'egg', 'egg'] as const
  assert.deepEqual(thingsIn(armfulOf(things)), things)
  assert.equal(thingIn(armfulOf(things)), null)
  assert.equal(armfulOf([]), null)
  // One thing is what it always was, also for a page from before armfuls.
  assert.equal(armfulOf(['egg']), itemOf('egg'))
  assert.equal(thingIn(itemOf('egg')), 'egg')
  for (const other of [null, 'tuna', 'kitchen-meal', 'kitchen-egg+nothing'])
    assert.deepEqual(thingsIn(other), [])
})

test('everything has a place of its own on the tray', () => {
  const all = [...DISH_IDS, ...FOOD_IDS]
  for (let from = 0; from < all.length; from++) {
    const things = all.slice(from, from + MAX_ARMFUL)
    const { full, wide, placed } = onTray(things)
    assert.equal(placed.length, things.length)
    assert.ok(wide <= 0.521)
    const spots = new Set(placed.map(({ x, z }) => `${x} ${z}`))
    assert.equal(spots.size, things.length)
    for (const { x } of placed) assert.ok(Math.abs(x) < full / 2)
  }
})
