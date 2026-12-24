import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  GRUMPY_AFTER_MS,
  OBSESSIONS,
  PRICES,
  RESALE,
  SURPRISE_PRICE,
  cheapOffer,
  findPiece,
  haggle,
  isComplete,
  isGrumpy,
  oneOfEach,
  rollPiece,
  sharesObsession,
  piecesForSale,
} from './obsessions.ts'
import { ITEMS } from './catalog.ts'
import { findTownsperson } from './townspeople.ts'

/** Gives these numbers one after the other, and then the last one for ever. */
const dice =
  (...rolls: Array<number>) =>
  () =>
    rolls.length > 1 ? rolls.shift()! : rolls[0]
const [cones] = OBSESSIONS

test('every obsession has six pieces and someone in town who shares it', () => {
  const ids = OBSESSIONS.flatMap(({ pieces }) => pieces.map(({ id }) => id))
  assert.equal(new Set(ids).size, ids.length)
  // Whoever carries one must not look as if it came from the shop.
  assert.ok(ITEMS.every(({ id }) => !ids.includes(id)))
  for (const { id, expert, pieces } of OBSESSIONS) {
    assert.ok(findTownsperson(expert), expert)
    assert.ok(sharesObsession(expert, id))
    assert.deepEqual(
      pieces.map(({ rarity }) => rarity),
      ['common', 'common', 'common', 'rare', 'rare', 'legendary'],
    )
  }
})

test('nobody earns money by buying and selling', () => {
  for (const rarity of ['common', 'rare', 'legendary'] as const) {
    const cheapest = haggle(
      Math.round(PRICES[rarity].min * 0.7),
      false,
      dice(0),
    ).price
    assert.ok(cheapest > RESALE[rarity], rarity)
  }
  const surprise =
    0.05 * RESALE.legendary + 0.25 * RESALE.rare + 0.7 * RESALE.common
  assert.ok(surprise < SURPRISE_PRICE)
})

test('luck decides how rare a piece is', () => {
  const rarity = (luck: number) =>
    rollPiece(cones, 'surprise', dice(luck, 0.99)).rarity
  assert.equal(rarity(0), 'legendary')
  assert.equal(rarity(0.1), 'rare')
  assert.equal(rarity(0.5), 'common')
  assert.equal(rollPiece(cones, 'pavement', dice(0.25, 0)).rarity, 'common')
})

test('three different pieces are for sale, at their own price', () => {
  for (const luck of [0, 0.3, 0.75, 0.999]) {
    const offers = piecesForSale(cones, { 'cone-plain': 2 }, () => luck)
    assert.equal(new Set(offers.map(({ piece }) => piece)).size, 3)
    for (const { piece, price } of offers) {
      const { min, max } = PRICES[findPiece(piece)!.rarity]
      assert.ok(price >= min && price <= max)
    }
  }
})

test('a bargain is never common, and is something they miss', () => {
  const pieces = { 'cone-lamp': 1, 'cone-eyes': 1 }
  assert.equal(cheapOffer(cones, pieces, dice(0)).piece, 'cone-gold')
  const all = { ...pieces, 'cone-gold': 1 }
  assert.notEqual(
    findPiece(cheapOffer(cones, all, dice(0)).piece)!.rarity,
    'common',
  )
})

test('a bargain is always cheaper, and nobody else sells the same', () => {
  for (const luck of [0, 0.3, 0.75, 0.999]) {
    const { piece, price } = cheapOffer(cones, {}, () => luck)
    assert.ok(price < PRICES[findPiece(piece)!.rarity].min)
    const others = piecesForSale(cones, {}, () => luck, piece)
    assert.equal(others.length, 3)
    assert.ok(others.every((one) => one.piece !== piece))
  }
})

test('only one of each moves along', () => {
  assert.deepEqual(
    oneOfEach({ 'cone-plain': 3, 'cone-gold': 1, 'cone-eyes': 0 }),
    { 'cone-plain': 1, 'cone-gold': 1 },
  )
})

test('haggling can go well, badly or very badly', () => {
  assert.deepEqual(haggle(100, false, dice(0.4, 0)), {
    answer: 'lower',
    price: 60,
  })
  assert.equal(haggle(100, true, dice(0.4, 0)).answer, 'no')
  assert.deepEqual(haggle(100, false, dice(0.9)), {
    answer: 'insulted',
    price: 100,
  })
})

test('a collection is complete with one of each', () => {
  const pieces = Object.fromEntries(cones.pieces.map(({ id }) => [id, 1]))
  assert.ok(isComplete(cones, pieces))
  assert.ok(!isComplete(cones, { ...pieces, 'cone-gold': 0 }))
})

test('going without makes grumpy', () => {
  assert.ok(!isGrumpy(1_000, 999 + GRUMPY_AFTER_MS))
  assert.ok(isGrumpy(1_000, 1_000 + GRUMPY_AFTER_MS))
})
