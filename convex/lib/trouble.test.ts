import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findItem } from './catalog.ts'
import { findTownsperson } from './townspeople.ts'
import {
  ARGUE_FINE,
  CLUES,
  COMPLAINTS,
  PARCEL_CONTENTS,
  DETAILS,
  HIDEOUTS,
  LASTS_MS,
  LEAK_BILL,
  WALLET_AND_PARCEL_OWNERS,
  PLUMBER_PRICE,
  PUDDLES,
  beginTrouble,
  beginAboutMusic,
  bikeRoute,
  canMop,
  complaint,
  finderReward,
  isDry,
  isFound,
  isInTown,
  knownPlaces,
  nextKind,
  pickOne,
  parcelTip,
  payable,
  scamOutcome,
  caretakersVerdict,
} from './trouble.ts'
import type { Leak } from './trouble.ts'

/** Math.random never gives 1, but almost. */
const ROLLS = [0, 0.2, 0.4, 0.6, 0.8, 0.999999]
const now = 1_000_000
const start = (kind: Parameters<typeof beginTrouble>[0], random: number) =>
  beginTrouble(kind, { id: 'x', now, roll: () => random })

test('never the same trouble twice in a row', () => {
  for (const last of ['wallet', 'leak', 'bike'])
    for (const random of ROLLS)
      assert.notEqual(
        nextKind({ busy: false, bikeGone: false, last }, random),
        last,
      )
})

test('one thing at a time, and the bike on its own', () => {
  const busy = { busy: true, last: undefined }
  for (const random of ROLLS) {
    assert.equal(nextKind({ ...busy, bikeGone: false }, random), 'bike')
    assert.equal(nextKind({ ...busy, bikeGone: true }, random), null)
    assert.notEqual(
      nextKind({ busy: false, bikeGone: true, last: undefined }, random),
      'bike',
    )
  }
  assert.equal(nextKind({ busy: true, bikeGone: false, last: 'bike' }, 0), null)
})

test('every trouble that can begin points at things that exist', () => {
  for (const random of ROLLS) {
    const wallet = start('wallet', random)
    assert.ok(wallet.kind === 'wallet' && DETAILS[wallet.detail])
    assert.ok(wallet.cash >= 18 && wallet.cash <= 38)
    assert.equal(wallet.endsAt, now + LASTS_MS.wallet)
    const complaint = start('complaint', random)
    assert.ok(complaint.kind === 'complaint' && COMPLAINTS[complaint.about])
  }
  for (const owner of WALLET_AND_PARCEL_OWNERS)
    assert.ok(findTownsperson(owner), owner)
  for (const one of PARCEL_CONTENTS)
    if ('item' in one) assert.ok(findItem(one.item), one.item)
})

test('honesty pays, but less than keeping it', () => {
  for (let cash = 18; cash <= 38; cash++) {
    assert.ok(finderReward(cash) > 0)
    assert.ok(finderReward(cash) < cash / 2)
  }
})

test('the puddle by the sink stays until the water is off', () => {
  const leak = start('leak', 0) as Leak
  assert.equal(leak.puddles.length, PUDDLES)
  assert.equal(canMop(leak, 0), false)
  assert.equal(canMop(leak, 1), true)
  assert.equal(canMop({ ...leak, open: false }, 0), true)
  assert.equal(canMop({ ...leak, puddles: [0] }, 1), false)
  assert.equal(isDry({ ...leak, puddles: [] }), false)
  assert.equal(isDry({ ...leak, open: false, puddles: [] }), true)
  assert.ok(PLUMBER_PRICE < LEAK_BILL)
})

test('a stolen bike has two different clues and then a place', () => {
  for (const first of ROLLS)
    for (const second of ROLLS) {
      const rolls = [first, second, first]
      const [one, two, place] = bikeRoute(() => rolls.shift()!)
      assert.notEqual(one, two)
      assert.ok(CLUES.some((clue) => clue === one))
      assert.ok(CLUES.some((clue) => clue === two))
      assert.ok(HIDEOUTS.some((hideout) => hideout === place))
    }
})

test('the players only know the places they got to', () => {
  const bike = { id: 'x', route: ['bell', 'flyer', 'yard'], back: false }
  assert.deepEqual(knownPlaces({ ...bike, known: 0 }), [])
  assert.deepEqual(knownPlaces({ ...bike, known: 2 }), ['bell', 'flyer'])
  assert.equal(isFound({ ...bike, known: 2 }), false)
  assert.equal(isFound({ ...bike, known: 3 }), true)
})

test('nobody pays more than there is', () => {
  assert.equal(payable(100, 30), 30)
  assert.equal(payable(12, 30), 12)
  assert.equal(payable(0, 30), 0)
})

test('luck stays small', () => {
  for (const random of ROLLS) {
    const tip = parcelTip(random)
    assert.ok(tip >= 6 && tip <= 10)
    assert.ok(Math.abs(scamOutcome(random)) <= 10)
    for (const answer of ['sorry', 'partner', 'pet', 'argue'] as const) {
      const { money, won } = caretakersVerdict(answer, random)
      assert.ok(money >= -ARGUE_FINE && money <= 10)
      if (!won) assert.ok(money < 0)
    }
    assert.equal(caretakersVerdict('partner', random).money, 0)
  }
})

test('the last one on a list can be picked, and nothing after it', () => {
  assert.equal(pickOne(['a', 'b'], 0), 'a')
  assert.equal(pickOne(['a', 'b'], 0.999999), 'b')
  assert.equal(pickOne(['a', 'b'], 1), 'b')
})

test('a bike can only be left in town', () => {
  assert.equal(isInTown({ x: 25, z: 53, turn: 0 }), true)
  assert.equal(isInTown({ x: 2_000, z: 0, turn: 0 }), false)
  assert.equal(isInTown({ x: NaN, z: 0, turn: 0 }), false)
})

test('the caretaker who comes because of the music talks about the music', () => {
  const caller = beginAboutMusic('a', now)
  assert.ok(caller.kind === 'complaint')
  assert.equal(caller.endsAt, now + LASTS_MS.complaint)
  assert.match(complaint(caller), /music/)
  const other = start('complaint', 0)
  assert.ok(other.kind === 'complaint')
  assert.equal(complaint(other), COMPLAINTS[0])
})
