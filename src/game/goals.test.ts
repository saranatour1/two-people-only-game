import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findArrival } from '../../convex/lib/arrivals.ts'
import { FOODS } from '../../convex/lib/catalog.ts'
import { nextGoal, whereFood } from './goals.ts'
import type { Facts } from './goals.ts'

const day: Facts = {
  petName: 'Pixel',
  me: 'mia',
  partner: { id: 'leo', name: 'Leo' },
  petAt: { at: 'flat' },
  learned: [],
  holds: null,
  has: () => false,
  atPost: [],
  hasBox: false,
  wallet: 100,
  noWork: null,
  wish: null,
  ready: false,
  full: false,
  onSofa: false,
  partnerOnSofa: false,
  fresh: null,
}
const knows = [{ itemId: 'tuna', verdict: 'loves' }]
const labelOf = (change: Partial<Facts>) =>
  nextGoal({ ...day, ...change }).label

test('the next step is whatever the pet wishes for', () => {
  assert.equal(labelOf({ partner: null }), 'Invite your partner')
  assert.equal(nextGoal({ ...day, partner: null }).opens, 'invite')
  assert.equal(labelOf({ wish: 'food' }), 'Find the food Pixel loves')
  assert.equal(labelOf({ wish: 'play' }), 'Play with Pixel')
  assert.equal(labelOf({ wish: 'stroke' }), 'Stroke Pixel')
  assert.equal(labelOf({}), 'Cook something for two')
  assert.equal(labelOf({ full: true }), 'Keep an eye on Pixel')
})

test('what is new waits until the pet wants nothing', () => {
  const fresh = findArrival('doner')!
  const goal = nextGoal({ ...day, fresh })
  assert.equal(goal.label, 'New: Döner')
  assert.equal(goal.opens, 'map')
  assert.equal(labelOf({ fresh, wish: 'stroke' }), 'Stroke Pixel')
  assert.equal(labelOf({ fresh, ready: true }), 'Sit down on the sofa')
})

test('it sends you for food that you can pay for and have not tried', () => {
  const hungry = { ...day, wish: 'food' } as const
  assert.equal(nextGoal(hungry).opens, 'shop')
  assert.equal(nextGoal({ ...hungry, wallet: 0 }).opens, 'map')
  const tuna = { ...hungry, has: (id: string) => id === 'tuna' }
  assert.match(nextGoal(tuna).why ?? '', /tuna/i)
  const all = FOODS.map(({ id }) => ({ itemId: id, verdict: 'okay' }))
  assert.equal(nextGoal({ ...hungry, learned: all }).opens, 'shop')
})

test('nobody is sent to work at night', () => {
  const noWork = 'No work until 06:00'
  for (const wish of ['food', 'play'] as const) {
    const goal = nextGoal({ ...day, wish, wallet: 0, noWork })
    assert.equal(goal.opens, undefined)
    assert.match(goal.why ?? '', /No work until 06:00\.$/)
  }
})

test('with something for it in your hands, that is the next step', () => {
  assert.equal(labelOf({ holds: 'food', ready: true }), 'Feed Pixel')
  assert.equal(labelOf({ holds: 'toy' }), 'Play with Pixel')
})

test('food that it loves comes before anything new', () => {
  const goal = nextGoal({ ...day, wish: 'food', learned: knows })
  assert.equal(goal.label, 'Serve Pixel what it loves')
  assert.match(goal.why ?? '', /tuna/i)
})

test('a toy that it loves says nothing about food', () => {
  const goal = nextGoal({
    ...day,
    wish: 'food',
    has: (id) => id === 'tuna' || id === 'kibble',
    learned: [
      { itemId: 'wand', verdict: 'loves' },
      { itemId: 'tuna', verdict: 'no' },
      { itemId: 'kibble', verdict: 'okay' },
    ],
  })
  assert.equal(goal.label, 'Find the food Pixel loves')
  assert.match(goal.why ?? '', /sardines/i)
})

test('food that was put away is still food', () => {
  const learned = [
    { itemId: 'tuna', verdict: 'no' },
    { itemId: 'kibble', verdict: 'okay' },
  ]
  const find = (parcels: Array<string>, away: Record<string, number>) =>
    whereFood({ learned, parcels, away })
  assert.equal(find([], {}), null)
  assert.equal(find(['wand'], { pate: 0 }), null)
  // It has refused that.
  assert.equal(find(['tuna'], { tuna: 1 }), null)
  assert.equal(find(['tuna'], { tuna: 1, raw: 3 }), 'fridge')
  assert.equal(find([], { kibble: 1 }), 'cupboard')
  assert.equal(find([], { pate: 1 }), 'cupboard')
  assert.equal(find(['kibble'], { pate: 3 }), 'door')
})

test('a box at home will do instead of a toy', () => {
  const bored = { ...day, wish: 'play' } as const
  assert.equal(nextGoal(bored).opens, 'shop')
  assert.equal(nextGoal({ ...bored, wallet: 0 }).opens, 'map')
  assert.equal(nextGoal({ ...bored, wallet: 0, hasBox: true }).opens, undefined)
})

test('a nap on a lap is not the evening on the sofa', () => {
  const lap = (userId: string) =>
    ({ at: 'lap', userId: userId as never }) as const
  assert.equal(labelOf({ petAt: lap('mia') }), 'Pixel is on your lap')
  assert.equal(labelOf({ petAt: lap('leo') }), 'Pixel is on the lap of Leo')
  assert.equal(
    labelOf({ petAt: lap('leo'), ready: true }),
    'Sit down on the sofa',
  )
})

test('it waits for both of you', () => {
  assert.equal(labelOf({ ready: true }), 'Sit down on the sofa')
  assert.equal(labelOf({ ready: true, onSofa: true }), 'Wait for Leo')
  assert.equal(
    labelOf({ ready: true, onSofa: true, partnerOnSofa: true }),
    'Sit still',
  )
})

test('it sends you to the post office before you pay for the same thing twice', () => {
  const food = nextGoal({ ...day, wish: 'food', atPost: ['tuna'] })
  assert.match(food.why ?? '', /tuna from the post office/)
  assert.equal(food.opens, 'map')
  const toy = nextGoal({ ...day, wish: 'play', atPost: ['kibble', 'wand'] })
  assert.match(toy.why ?? '', /post office/)
  // What it has refused before is not worth the way.
  const learned = [{ itemId: 'tuna', verdict: 'no' }]
  const other = nextGoal({ ...day, wish: 'food', atPost: ['tuna'], learned })
  assert.equal(other.opens, 'shop')
})
