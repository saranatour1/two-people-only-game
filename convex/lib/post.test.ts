import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Favourite } from './favourite.ts'
import {
  CHANCE_PARCEL_IS_MISSED,
  PET_CAN_WAIT_FROM_FOOD,
  NO_MISSED_PARCELS_FOR_MS,
  excuse,
  isMissed,
  waitingIn,
} from './post.ts'

const now = 1_800_000_000_000
const unlucky = () => 0
/** After the first evening, with a pet that is full and wants to be stroked. */
const favourite = {
  last: { winner: 'anna', at: 0, why: { kind: 'mood' }, deeds: {} },
  wish: { kind: 'stroke', from: 0 },
} as unknown as Favourite
const home = { favourite, needs: { food: { level: 95, at: now } } }
const wishing = (kind: 'food' | 'play') => ({
  ...home,
  favourite: { ...favourite, wish: { kind, from: now } },
})

test('only some parcels are missed', () => {
  assert.ok(isMissed(home, ['tuna'], now, unlucky))
  assert.ok(isMissed(home, ['wand'], now, unlucky))
  assert.ok(!isMissed(home, ['tuna'], now, () => CHANCE_PARCEL_IS_MISSED))
  assert.ok(!isMissed(home, ['unknown'], now, unlucky))
})

test('the first evening goes without a trip to the post office', () => {
  const { last: _, ...first } = favourite
  assert.ok(!isMissed({ ...home, favourite: first }, ['tuna'], now, unlucky))
  assert.ok(!isMissed({ needs: home.needs }, ['tuna'], now, unlucky))
})

test('one parcel waits at a time, and then all arrive for a while', () => {
  const waiting = { itemId: 'tuna', says: 'Whoops!' }
  const long = now - 10 * NO_MISSED_PARCELS_FOR_MS
  const has = (post: object) =>
    isMissed({ ...home, post }, ['wand'], now, unlucky)
  assert.ok(!has({ waiting, missedAt: long }))
  assert.ok(!has({ missedAt: now - NO_MISSED_PARCELS_FOR_MS + 1 }))
  assert.ok(has({ missedAt: now - NO_MISSED_PARCELS_FOR_MS }))
})

test('what the pet needs always arrives', () => {
  const hungry = { food: { level: PET_CAN_WAIT_FROM_FOOD - 1, at: now } }
  assert.ok(!isMissed({ ...home, needs: hungry }, ['tuna'], now, unlucky))
  assert.ok(isMissed({ ...home, needs: hungry }, ['wand'], now, unlucky))
  assert.ok(!isMissed(wishing('food'), ['tuna'], now, unlucky))
  assert.ok(isMissed(wishing('food'), ['wand'], now, unlucky))
  assert.ok(!isMissed(wishing('play'), ['wand'], now, unlucky))
})

test('one thing that cannot wait gets the whole box delivered', () => {
  assert.ok(isMissed(home, ['tuna', 'wand', 'tuna'], now, unlucky))
  assert.ok(!isMissed(wishing('play'), ['tuna', 'wand'], now, unlucky))
  assert.ok(!isMissed(wishing('food'), ['wand', 'tuna'], now, unlucky))
})

test('everything in the box waits', () => {
  const says = 'Whoops!'
  assert.deepEqual(waitingIn({}), [])
  assert.deepEqual(waitingIn({ waiting: { itemId: 'tuna', says } }), ['tuna'])
  assert.deepEqual(
    waitingIn({ waiting: { itemId: 'tuna', more: ['wand', 'tuna'], says } }),
    ['tuna', 'wand', 'tuna'],
  )
})

test('the courier always has an excuse', () => {
  for (const wasIn of [true, false])
    for (const at of [0, 0.5, 0.999])
      assert.match(
        excuse(wasIn, () => at),
        /^Whoops!/,
      )
})
