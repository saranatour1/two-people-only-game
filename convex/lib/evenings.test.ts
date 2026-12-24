import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GenericId } from 'convex/values'
import type { Deed, Deeds, Favourite, WishKind } from './favourite.ts'
import {
  WISHES_A_DAY,
  afterDeed,
  afterPick,
  eveningFor,
  isTimeForSofa,
  pickFavourite,
  wishOf,
  pointsFor,
} from './favourite.ts'

/** Plays thousands of evenings, to see whether the game is fair to both. */

type Player = GenericId<'users'>
const ANNA = 'anna' as Player
const BEN = 'ben' as Player
const BOTH = [ANNA, BEN] as const
const SECOND = 1_000
const MINUTE = 60 * SECOND

/** The same rolls in every run, so that a failure is never bad luck. */
function seeded(seed = 5) {
  let state = seed
  return () => (state = (state * 16_807) % 2_147_483_647) / 2_147_483_647
}

/** How often Anna wins, and the longest anybody won without a break. */
function season(anna: Deeds, ben: Deeds, evenings = 5_000) {
  const random = seeded()
  let favourite: Favourite = {}
  let wins = 0
  let longest = 0
  for (let evening = 0; evening < evenings; evening++) {
    const deeds = { [ANNA]: anna, [BEN]: ben }
    const picked = pickFavourite({ ...favourite, deeds }, BOTH, evening, random)
    favourite = afterPick(favourite, picked, false, random)
    if (picked.winner === ANNA) wins++
    longest = Math.max(longest, favourite.streak ?? 0)
  }
  return { share: wins / evenings, longest }
}

/** More than anybody gets done in one evening. */
const EVERYTHING: Deeds = {
  wish: 9,
  loved: 9,
  ate: 9,
  played: 9,
  box: 9,
  walked: 9,
  found: 9,
  stroked: 99,
  chore: 9,
}
const NICE = Object.keys(EVERYTHING) as Array<Deed>
const AWFUL: Deeds = {
  refused: 9,
  hated: 9,
  enough: 9,
  bathed: 9,
  gotUp: 9,
  scolded: 9,
}

test('two who do the same win the same, wherever they sit', () => {
  for (const deeds of [{}, { ate: 1, stroked: 5 }, EVERYTHING]) {
    const { share, longest } = season(deeds, deeds)
    assert.ok(share > 0.47 && share < 0.53, String(share))
    assert.ok(longest <= 3, String(longest))
  }
  const better = { ate: 1 }
  const left = season(better, {}).share
  const right = 1 - season({}, better).share
  assert.ok(Math.abs(left - right) < 0.03)
})

test('nobody wins for ever, not even against the worst flatmate in Soltau', () => {
  const { share, longest } = season(EVERYTHING, AWFUL)
  assert.ok(longest <= 4, String(longest))
  assert.ok(share < 0.8, String(share))
})

test('but being good to it pays, and a little better helps a little', () => {
  const shares = [{}, { chore: 1 }, { box: 1 }, { box: 1, ate: 1 }, EVERYTHING]
    // Against somebody who does nothing at all.
    .map((deeds) => season(deeds, {}).share)
  shares.forEach((share, index) => {
    if (index > 0) assert.ok(share > shares[index - 1], String(shares))
  })
  assert.ok(shares.at(-1)! > 0.65)
})

test('no single thing beats a bit of everything', () => {
  // What anybody can do in an evening, once each and without the wishes.
  const allRound = { ate: 1, box: 1, stroked: 5, chore: 1 }
  for (const deed of NICE.filter((one) => one !== 'wish')) {
    const { share } = season({ [deed]: 1_000 }, allRound)
    assert.ok(share < 0.52, `${deed}: ${share}`)
  }
})

test('what costs nothing is worth more than what money buys', () => {
  const most = (deeds: ReadonlyArray<Deed>) =>
    deeds.reduce((sum, deed) => sum + pointsFor(deed, 1_000), 0)
  assert.ok(most(['box', 'stroked', 'walked']) > most(['loved', 'played']))
})

test('everything nice counts for you, and everything else against you', () => {
  for (const deed of NICE) assert.ok(pointsFor(deed, 1) > 0, deed)
  for (const deed of Object.keys(AWFUL)) assert.ok(pointsFor(deed, 1) < 0, deed)
  // A meal it loves is better than one it only eats, however many there are.
  for (const count of [1, 2, 5])
    assert.ok(pointsFor('loved', count) > pointsFor('ate', count))
})

const GRANTS: Record<WishKind, Deed> = {
  food: 'ate',
  play: 'box',
  stroke: 'stroked',
}
const TRIES = Object.values(GRANTS)

/** Does `deeds` in turn, one every second, until it is time for the sofa. */
function rush(before: Favourite | undefined, start: number, isFull: boolean) {
  const random = seeded()
  let favourite = before
  let now = start
  for (; !isTimeForSofa(favourite); now += SECOND) {
    assert.ok(now - start < 60 * MINUTE, 'the evening never ends')
    const deed = TRIES[((now - start) / SECOND) % TRIES.length]
    const how = { userId: ANNA, deed, now, isFull }
    favourite = afterDeed(favourite, how, random)
  }
  return { favourite: favourite!, took: now - start }
}

test('nobody makes all wishes come true before the other one sees them', () => {
  for (const isFull of [true, false]) {
    const first = rush(undefined, 0, isFull)
    assert.ok(first.took > MINUTE, `first evening: ${first.took} ms`)
    const at = first.took
    const picked = pickFavourite(first.favourite, BOTH, at, seeded())
    const next = afterPick(first.favourite, picked, isFull, seeded())
    const second = rush(next, at, isFull)
    assert.ok(second.took > 5 * MINUTE, `next evening: ${second.took} ms`)
  }
})

test('a wish counts from the moment it shows, for whoever is first', () => {
  const from = 10 * MINUTE
  const wish = { kind: 'play', from } as const
  const box = (userId: Player, now: number, favourite: Favourite = { wish }) =>
    afterDeed(favourite, { userId, deed: 'box', now, isFull: false }, seeded())
  const early = box(ANNA, from - MINUTE)
  assert.equal(early.met, 0)
  // It still remembers who gave it a box.
  assert.deepEqual(early.deeds, { [ANNA]: { box: 1 } })
  assert.deepEqual(wishOf(early), wish)
  const first = box(BEN, from, early)
  assert.equal(first.met, 1)
  assert.equal(first.deeds?.[BEN]?.wish, 1)
  const late = box(ANNA, from + SECOND, first)
  assert.equal(late.deeds?.[ANNA]?.wish, undefined)
})

test('a pet that ate before it could ask does not wait until it is hungry', () => {
  const wish = { kind: 'food', from: 10 * MINUTE } as const
  const eats = (isFull: boolean) =>
    afterDeed(
      { wish },
      { userId: ANNA, deed: 'loved', now: 0, isFull },
      seeded(),
    )
  assert.notEqual(wishOf(eats(true))?.kind, 'food')
  assert.equal(wishOf(eats(true))?.from, wish.from)
  assert.equal(eats(true).met, 0)
  assert.deepEqual(wishOf(eats(false)), wish)
})

test('two who race for every wish share them, and the lap', () => {
  const random = seeded()
  let favourite: Favourite = {}
  let now = 0
  let wins = 0
  let longest = 0
  const evenings = 2_000
  for (let evening = 0; evening < evenings; evening++) {
    for (let wish = 0; wish < WISHES_A_DAY; wish++) {
      const { kind, from } = wishOf(favourite)!
      now = Math.max(now, from) + SECOND
      const userId = random() < 0.5 ? ANNA : BEN
      const how = { userId, deed: GRANTS[kind], now, isFull: false }
      favourite = afterDeed(favourite, how, random)
    }
    assert.ok(isTimeForSofa(favourite))
    const picked = pickFavourite(favourite, BOTH, now, random)
    favourite = afterPick(favourite, picked, false, random)
    if (picked.winner === ANNA) wins++
    longest = Math.max(longest, favourite.streak ?? 0)
  }
  assert.ok(Math.abs(wins / evenings - 0.5) < 0.04, String(wins / evenings))
  assert.ok(longest <= 4, String(longest))
})

test('nobody sees what the other one did before it has picked', () => {
  const seen = (ben: Deeds) =>
    eveningFor({ met: 1, deeds: { [ANNA]: { ate: 1 }, [BEN]: ben } }, ANNA)
  assert.deepEqual(seen(EVERYTHING), seen(AWFUL))
  assert.deepEqual(seen(AWFUL).mine, { ate: 1 })
  const deeds = { [ANNA]: { ate: 1 }, [BEN]: AWFUL }
  const picked = pickFavourite({ deeds }, BOTH, 0, seeded())
  const after = eveningFor(afterPick({}, picked, false, seeded()), ANNA)
  assert.deepEqual(after.last?.deeds[BEN], AWFUL)
})
