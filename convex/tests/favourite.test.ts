import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GenericId } from 'convex/values'
import type { Deed, Deeds, Favourite } from '../lib/favourite.ts'
import {
  WISHES_A_DAY,
  afterDeed,
  afterPick,
  isTimeForSofa,
  nextWish,
  pickFavourite,
  whyText,
  wishOf,
  withoutLeaver,
  pointsFor,
} from '../lib/favourite.ts'

const ANNA = 'anna' as GenericId<'users'>
const BEN = 'ben' as GenericId<'users'>
const BOTH = [ANNA, BEN] as const
const half = () => 0.5

const does = (
  favourite: Favourite | undefined,
  userId: GenericId<'users'>,
  deed: Deed,
  now = 1_000,
) => afterDeed(favourite, { userId, deed, now, isFull: false }, half)

test('a new pet wants food at once', () => {
  assert.deepEqual(wishOf(undefined), { kind: 'food', from: 0 })
  assert.equal(isTimeForSofa(undefined), false)
})

test('a meal it eats makes the wish come true, and one it refuses does not', () => {
  const refused = does(undefined, ANNA, 'refused')
  assert.equal(refused.met, 0)
  assert.equal(wishOf(refused)?.kind, 'food')
  const ate = does(refused, BEN, 'ate')
  assert.equal(ate.met, 1)
  assert.notEqual(wishOf(ate)?.kind, 'food')
  assert.equal(ate.deeds?.[BEN]?.wish, 1)
  assert.equal(ate.deeds?.[ANNA]?.wish, undefined)
})

test('after enough wishes it is time for the sofa', () => {
  let favourite: Favourite | undefined
  for (let i = 0; i < WISHES_A_DAY; i++) {
    const wish = wishOf(favourite)!
    const deed = { food: 'ate', play: 'box', stroke: 'stroked' } as const
    favourite = does(favourite, ANNA, deed[wish.kind], wish.from)
  }
  assert.equal(isTimeForSofa(favourite), true)
  assert.equal(wishOf(favourite), null)
  assert.equal(does(favourite, BEN, 'loved').met, WISHES_A_DAY)
})

test('never the same wish twice, nor food for a full pet', () => {
  for (const roll of [0, 0.4, 0.99]) {
    assert.notEqual(nextWish('play', false, 0, () => roll).kind, 'play')
    assert.equal(nextWish('play', true, 0, () => roll).kind, 'stroke')
  }
})

test('nothing counts while it makes up its mind', () => {
  const picking = { met: 3, pickingUntil: 5_000 }
  assert.equal(does(picking, ANNA, 'loved', 4_000), picking)
})

test('one kind of deed is only worth so much', () => {
  assert.equal(pointsFor('stroked', 3), 6)
  assert.equal(pointsFor('stroked', 500), 24)
  assert.equal(pointsFor('enough', 50), -24)
  assert.equal(pointsFor('from an older version', 3), 0)
})

test('it picks whoever was better to it, and says why', () => {
  const deeds = { [ANNA]: { loved: 1, wish: 1 }, [BEN]: { refused: 1 } }
  const picked = pickFavourite({ deeds }, BOTH, 9, half)
  assert.equal(picked.winner, ANNA)
  assert.deepEqual(picked.why, { kind: 'deed', by: ANNA, deed: 'loved' })
  assert.equal(whyText(picked, String), 'It was the good food.')
})

test('what the other one did can matter more', () => {
  const deeds = { [ANNA]: { stroked: 1 }, [BEN]: { gotUp: 1 } }
  const picked = pickFavourite({ deeds }, BOTH, 9, half)
  assert.equal(picked.winner, ANNA)
  assert.equal(
    whyText(picked, () => 'Ben'),
    'It has not forgotten being thrown off that lap, Ben.',
  )
})

test('it says so when more wishes were not enough', () => {
  const lost = (anna: Deeds, ben: Deeds, whims = [0.5, 0.5]) => {
    const deeds = { [ANNA]: anna, [BEN]: ben }
    const picked = pickFavourite({ deeds }, BOTH, 9, () => whims.shift()!)
    assert.equal(picked.winner, BEN)
    return picked
  }
  const food = lost({ wish: 2 }, { wish: 1, loved: 1 })
  assert.equal(
    whyText(food, () => 'Anna', ANNA),
    'You made more wishes come true, but it liked the good food more.',
  )
  const bath = lost({ wish: 2, bathed: 2 }, { wish: 1 })
  assert.equal(
    whyText(bath, () => 'Anna'),
    'Anna made more wishes come true, but it has not forgotten the bath.',
  )
  const whim = lost({ wish: 2 }, { wish: 1 }, [0, 1])
  assert.equal(
    whyText(whim, () => 'Anna'),
    'Anna made more wishes come true, but it did not care.',
  )
})

test('wishes can be the reason, and what both did is not', () => {
  const deeds = { [ANNA]: { wish: 2, loved: 1 }, [BEN]: { wish: 1, loved: 1 } }
  const picked = pickFavourite({ deeds }, BOTH, 9, half)
  assert.equal(picked.winner, ANNA)
  assert.equal(whyText(picked, String), 'It was the wishes.')
})

test('it gets bored of the same lap', () => {
  const deeds = { [ANNA]: { ate: 2 }, [BEN]: { stroked: 2 } }
  const last = {
    winner: ANNA,
    at: 0,
    why: { kind: 'mood' },
    deeds: {},
  } as const
  assert.equal(pickFavourite({ deeds }, BOTH, 9, half).winner, ANNA)
  const bored = pickFavourite({ deeds, last, streak: 2 }, BOTH, 9, half)
  assert.equal(bored.winner, BEN)
  assert.deepEqual(bored.why, { kind: 'bored' })
  assert.equal(whyText(bored, String), 'It wanted a different lap this time.')
})

test('two who did nothing are picked by whim', () => {
  const rolls = [0.1, 0.9]
  const picked = pickFavourite({}, BOTH, 9, () => rolls.shift()!)
  assert.equal(picked.winner, BEN)
  assert.equal(whyText(picked, String), 'It felt like it.')
})

test('the next evening starts from nothing, and counts who won', () => {
  const picked = pickFavourite(
    { deeds: { [ANNA]: { loved: 1 } } },
    BOTH,
    9,
    half,
  )
  const once = afterPick({ met: 3 }, picked, false, half)
  assert.equal(once.met, 0)
  assert.equal(once.deeds, undefined)
  assert.equal(once.streak, 1)
  const twice = afterPick(once, picked, false, half)
  assert.equal(twice.streak, 2)
  assert.equal(twice.wins?.[ANNA], 2)
})

test('whoever moves out is forgotten', () => {
  const picked = pickFavourite(
    { deeds: { [ANNA]: { loved: 1 } } },
    BOTH,
    9,
    half,
  )
  const favourite = afterPick({}, picked, false, half)
  const left = withoutLeaver(
    { ...favourite, deeds: { [BEN]: { ate: 1 } } },
    ANNA,
  )
  assert.deepEqual(left.wins, {})
  assert.equal(left.last, undefined)
  assert.deepEqual(left.deeds, { [BEN]: { ate: 1 } })
})
