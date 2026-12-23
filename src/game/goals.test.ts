import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOODS } from '../../convex/lib/catalog.ts'
import { isEvening, nextGoal } from './goals.ts'
import type { Facts } from './goals.ts'

const day: Facts = {
  petName: 'Pixel',
  me: 'mia',
  partner: { id: 'leo', name: 'Leo' },
  petAt: { at: 'flat' },
  learned: [],
  holds: null,
  hasFood: () => false,
  wallet: 100,
  stroked: false,
  full: false,
  hour: 12,
  onSofa: false,
}
const knows = [{ itemId: 'tuna', verdict: 'loves' }]
const labelOf = (change: Partial<Facts>) =>
  nextGoal({ ...day, ...change }).label

test('one step leads to the next, until evening', () => {
  assert.equal(labelOf({ partner: null }), 'Invite your partner')
  assert.equal(labelOf({}), 'Find the food Pixel loves')
  assert.equal(labelOf({ learned: knows }), 'Stroke Pixel')
  assert.equal(
    labelOf({ learned: knows, stroked: true }),
    'Cook something for two',
  )
  assert.equal(
    labelOf({ learned: knows, stroked: true, full: true }),
    'Spoil Pixel until evening',
  )
  assert.equal(labelOf({ hour: 20 }), 'Sit down on the sofa')
  assert.equal(labelOf({ hour: 20, onSofa: true }), 'Sit still')
})

test('it sends you for food that you can pay for and have not tried', () => {
  assert.equal(nextGoal(day).opens, 'shop')
  assert.equal(nextGoal({ ...day, wallet: 0 }).opens, 'map')
  assert.match(
    nextGoal({ ...day, hasFood: (id) => id === 'tuna' }).why,
    /tuna/i,
  )
  const all = FOODS.map(({ id }) => ({ itemId: id, verdict: 'okay' }))
  assert.equal(labelOf({ learned: all }), 'Stroke Pixel')
})

test('with something for it in your hands, that is the next step', () => {
  assert.equal(labelOf({ holds: 'food', hour: 20 }), 'Feed Pixel')
  assert.equal(labelOf({ holds: 'toy' }), 'Play with Pixel')
})

test('a lap is a lap at any hour', () => {
  assert.equal(
    labelOf({ petAt: { at: 'lap', userId: 'mia' as never } }),
    'Pixel has picked you',
  )
  assert.equal(
    labelOf({ petAt: { at: 'lap', userId: 'leo' as never } }),
    'Pixel has picked Leo',
  )
})

test('evening goes past midnight', () => {
  assert.deepEqual([18, 19, 23, 1, 2].map(isEvening), [
    false,
    true,
    true,
    true,
    false,
  ])
})
