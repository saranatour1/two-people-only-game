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
  isInBath: false,
  isCross: false,
  isPetFull: false,
  learned: [],
  holds: null,
  partnerHolds: null,
  where: () => null,
  coming: [],
  atPost: [],
  hasBox: false,
  hasFreeBox: true,
  wallet: 100,
  noWork: null,
  wish: null,
  ready: false,
  full: false,
  onSofa: false,
  partnerOnSofa: false,
  fresh: null,
  isFirstEvening: false,
  hasNewNeighbours: false,
}
const knows = [{ itemId: 'tuna', verdict: 'loves' }]
const labelOf = (change: Partial<Facts>) =>
  nextGoal({ ...day, ...change }).label

test('the next step is whatever the pet wishes for', () => {
  assert.equal(labelOf({ partner: null }), 'Invite your partner')
  assert.equal(nextGoal({ ...day, partner: null }).opens, 'invite')
  assert.equal(labelOf({ wish: 'food' }), 'Buy corner shop kibble')
  assert.equal(labelOf({ wish: 'play' }), 'Buy a toy')
  assert.equal(labelOf({ wish: 'stroke' }), 'Stroke Pixel')
  assert.equal(labelOf({}), 'Cook something for two')
  assert.equal(labelOf({ full: true }), 'Keep an eye on Pixel')
})

test('someone alone feeds the pet once and then invites', () => {
  const alone = { partner: null, wish: 'food' } as const
  const learned = [{ itemId: 'kibble', verdict: 'no' }]
  assert.equal(labelOf(alone), 'Buy corner shop kibble')
  assert.equal(labelOf({ ...alone, learned }), 'Invite your partner')
  assert.equal(labelOf({ ...alone, holds: 'food' }), 'Feed Pixel')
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
  const tunaIn = (place: 'door' | 'cupboard') =>
    nextGoal({ ...hungry, where: (id) => (id === 'tuna' ? place : null) })
  assert.equal(tunaIn('door').label, 'Get the tinned tuna')
  assert.match(tunaIn('door').why ?? '', /front door/)
  assert.equal(tunaIn('door').at, 'parcel-tuna')
  assert.match(tunaIn('cupboard').why ?? '', /kitchen cupboard/)
  assert.equal(tunaIn('cupboard').at, 'kitchen-cupboard')
  const all = FOODS.map(({ id }) => ({ itemId: id, verdict: 'okay' }))
  assert.equal(nextGoal({ ...hungry, learned: all }).opens, 'shop')
})

test('nobody is sent to work at night', () => {
  const noWork = 'No work until 06:00'
  const goal = nextGoal({ ...day, wish: 'food', wallet: 0, noWork })
  assert.equal(goal.label, 'Stroke Pixel')
  assert.equal(goal.opens, undefined)
  assert.match(goal.why ?? '', /No work until 06:00\.$/)
})

test('food it does not mind will do when the new kind costs too much', () => {
  const learned = FOODS.filter(({ price }) => price < 18).map(({ id }) => ({
    itemId: id,
    verdict: id === 'kibble' ? 'okay' : 'no',
  }))
  const poor = { ...day, wish: 'food', wallet: 13, learned } as const
  assert.equal(labelOf(poor), 'Buy corner shop kibble')
  const where = (id: string) => (id === 'kibble' ? 'cupboard' : null)
  assert.equal(nextGoal({ ...poor, where }).at, 'kitchen-cupboard')
  assert.equal(labelOf({ ...poor, wallet: 3 }), 'Earn some money')
})

test('a pet that is not there can still be shopped for', () => {
  const outWith = (userId: string) =>
    ({ at: 'out', userId: userId as never }) as const
  assert.equal(
    labelOf({ petAt: outWith('mia'), wish: 'play' }),
    'Bring Pixel home',
  )
  const leo = { petAt: outWith('leo') }
  assert.equal(labelOf({ ...leo, wish: 'play' }), 'Wait for Pixel')
  assert.equal(labelOf({ ...leo, holds: 'food' }), 'Wait for Pixel')
  assert.equal(labelOf({ ...leo, wish: 'food' }), 'Buy corner shop kibble')
  assert.equal(labelOf({ isInBath: true, wish: 'stroke' }), 'Wait for Pixel')
  assert.equal(labelOf({ petAt: { at: 'grandma' } }), 'Fetch Pixel')
  assert.equal(labelOf({ petAt: { at: 'lost' } }), 'Pixel is gone')
})

test('nobody is told to do what the pet or their hands refuse', () => {
  const cross = nextGoal({ ...day, wish: 'stroke', isCross: true })
  assert.equal(cross.label, 'Leave Pixel alone for a moment')
  assert.equal(cross.at, undefined)
  assert.equal(labelOf({ holds: 'food', isPetFull: true }), 'Put the food back')
  const why = (change: Partial<Facts>) =>
    nextGoal({ ...day, holds: 'other', ...change }).why ?? ''
  assert.match(why({ wish: 'stroke' }), /hands are full/)
  assert.doesNotMatch(why({ wish: 'food' }), /hands are full/)
})

test('with something for it in your hands, that is the next step', () => {
  assert.equal(labelOf({ holds: 'food', ready: true }), 'Feed Pixel')
  assert.equal(labelOf({ holds: 'toy' }), 'Play with Pixel')
})

test('food that it loves comes before anything new', () => {
  const goal = nextGoal({ ...day, wish: 'food', learned: knows })
  assert.equal(goal.label, 'Buy tinned tuna')
})

test('a toy that it loves says nothing about food', () => {
  const goal = nextGoal({
    ...day,
    wish: 'food',
    where: (id) => (id === 'tuna' || id === 'kibble' ? 'cupboard' : null),
    learned: [
      { itemId: 'wand', verdict: 'loves' },
      { itemId: 'tuna', verdict: 'no' },
      { itemId: 'kibble', verdict: 'okay' },
    ],
  })
  assert.equal(goal.label, 'Buy sardines in oil')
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
  assert.equal(find(['tuna'], { tuna: 1 }), null)
  assert.equal(find(['tuna'], { tuna: 1, raw: 3 }), 'fridge')
  assert.equal(find([], { kibble: 1 }), 'cupboard')
  assert.equal(find([], { pate: 1 }), 'cupboard')
  assert.equal(find(['kibble'], { pate: 3 }), 'door')
})

test('a box will do instead of a toy', () => {
  const bored = { ...day, wish: 'play' } as const
  assert.equal(nextGoal(bored).opens, 'shop')
  assert.equal(nextGoal({ ...bored, wallet: 0 }).at, 'trash')
  assert.equal(nextGoal({ ...bored, wallet: 0, hasBox: true }).at, 'boxes')
})

test('nobody is sent to an empty bin for a box', () => {
  const bored = { ...day, wish: 'play', hasFreeBox: false } as const
  assert.equal(nextGoal(bored).label, 'Buy a toy')
  assert.equal(
    nextGoal({ ...bored, coming: ['wand'] }).label,
    'Wait for the toy',
  )
  const poor = { ...bored, wallet: 0 }
  assert.equal(nextGoal(poor).label, 'Earn some money')
  const closed = nextGoal({ ...poor, noWork: 'No work on Sundays' })
  assert.equal(closed.label, 'Stroke Pixel')
  assert.equal(closed.why, 'Crinkle ball costs €9. No work on Sundays.')
})

test('a toy waits by the door until the pet loves it', () => {
  const wand = {
    ...day,
    wish: 'play',
    where: (id: string) => (id === 'wand' ? 'door' : null),
  } as const
  assert.equal(nextGoal(wand).at, 'parcel-wand')
  const learned = [{ itemId: 'wand', verdict: 'loves' }]
  assert.equal(nextGoal({ ...wand, learned }).at, 'toy')
})

test('nobody is told to buy what is already on its way', () => {
  const food = nextGoal({ ...day, wish: 'food', coming: ['kibble'] })
  assert.equal(food.label, 'Wait for the food')
  assert.equal(food.opens, undefined)
  const toy = nextGoal({ ...day, wish: 'play', coming: ['wand'] })
  assert.equal(toy.opens, undefined)
  assert.equal(toy.at, 'trash')
})

test('what your partner is bringing is not bought again', () => {
  const food = { wish: 'food', partnerHolds: 'food' } as const
  assert.equal(labelOf(food), 'Stroke Pixel')
  assert.equal(labelOf({ ...food, wish: 'play' }), 'Buy a toy')
  assert.equal(labelOf({ ...food, holds: 'food' }), 'Feed Pixel')
})

test('on the first evening there is nothing but the wishes', () => {
  const first = { isFirstEvening: true, hasNewNeighbours: true }
  assert.equal(labelOf(first), 'Wait for the next wish')
  assert.equal(labelOf({ ...first, wish: 'stroke' }), 'Stroke Pixel')
  assert.equal(labelOf({ ...first, ready: true }), 'Sit down on the sofa')
})

test('the neighbours are worth a visit once the pet wants nothing', () => {
  const met = { hasNewNeighbours: true }
  assert.equal(labelOf(met), 'Ring at your neighbours’ door')
  assert.equal(labelOf({ ...met, wish: 'food' }), 'Buy corner shop kibble')
  assert.equal(
    labelOf({ ...met, fresh: findArrival('doner')! }),
    'Ring at your neighbours’ door',
  )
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
  assert.equal(food.label, 'Fetch the tinned tuna')
  assert.equal(food.opens, 'map')
  const toy = nextGoal({ ...day, wish: 'play', atPost: ['kibble', 'wand'] })
  assert.match(toy.why ?? '', /post office/)
  const learned = [{ itemId: 'tuna', verdict: 'no' }]
  const other = nextGoal({ ...day, wish: 'food', atPost: ['tuna'], learned })
  assert.equal(other.opens, 'shop')
})
