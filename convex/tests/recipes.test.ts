import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stockOf } from '../lib/kitchen.ts'
import { addArmfulToPan } from '../lib/recipes.ts'

test('what belongs together goes in the pan, and the rest stays', () => {
  const { kitchen, added, left, why } = addArmfulToPan(
    {},
    ['egg'],
    ['milk', 'egg', 'flour'],
  )
  assert.deepEqual(added, ['milk', 'flour'])
  assert.deepEqual(left, ['egg'])
  assert.equal(typeof why, 'string')
  assert.equal(stockOf(kitchen, 'milk'), stockOf({}, 'milk') - 1)
  assert.equal(stockOf(kitchen, 'egg'), stockOf({}, 'egg'))
})

test('nothing comes out of an empty fridge', () => {
  const { added, left } = addArmfulToPan({ stock: { milk: 0 } }, [], ['milk'])
  assert.deepEqual([added, left], [[], ['milk']])
})
