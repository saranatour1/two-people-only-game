import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOODS, SHIFTS } from '../lib/catalog.ts'
import {
  CATCHES,
  FISH_IDS,
  catchOf,
  kindOf,
  priceOf,
  sellFrom,
} from '../lib/fishing.ts'

test('bigger and rarer fish pay more', () => {
  for (const kind of FISH_IDS) {
    const [least, most] = CATCHES[kind].cm
    const small = priceOf({ kind, cm: least })
    const big = priceOf({ kind, cm: most })
    assert.ok(Number.isInteger(small) && small >= 1, kind)
    assert.ok(big >= small, kind)
  }
  assert.ok(
    priceOf({ kind: 'pike', cm: 110 }) > priceOf({ kind: 'pike', cm: 50 }),
  )
  assert.ok(
    priceOf({ kind: 'salmon', cm: 80 }) > 2 * priceOf({ kind: 'chub', cm: 62 }),
  )
  assert.ok(
    priceOf({ kind: 'koi', cm: 40 }) >
      priceOf({ kind: 'crucian-carp', cm: 40 }),
  )
})

test('a shift pays better than fishing with everything, in any month', () => {
  const [, cafe] = SHIFTS
  const FASTEST_CATCH_IN_PRACTICE_MS = 25_000
  const catches = cafe.durationMs / FASTEST_CATCH_IN_PRACTICE_MS
  for (const water of ['town', 'meadow'] as const)
    for (let month = 0; month < 12; month++) {
      const all = Array.from({ length: 1_500 }, (_, index) =>
        catchOf({
          by: 'anna',
          water,
          power: 1,
          at: Date.UTC(2027, month, 1) + index * 1_600_009,
          fly: true,
          glow: true,
          cheese: true,
          map: true,
          boilies: true,
          clean: 3,
        }),
      ).filter(({ kind }) => !kindOf(kind).junk)
      const usual =
        all.reduce((sum, fish) => sum + priceOf(fish), 0) / all.length
      assert.ok(usual > 3, `€${usual}`)
      assert.ok(catches * usual < cafe.pay, `€${usual} in month ${month}`)
    }
})

test('the usual fish is worth more in the bowl', () => {
  assert.ok(priceOf({ kind: 'perch', cm: 30 }) < FOODS[0].price)
  assert.ok(priceOf({ kind: 'roach', cm: 25 }) < FOODS[0].price)
})

test('a fish is sold once, whoever is faster', () => {
  const roach = { kind: 'roach', cm: 20 }
  const pike = { kind: 'pike', cm: 90 }
  const bucket = [roach, pike]
  const first = sellFrom(bucket, [pike])!
  assert.deepEqual(first.left, [roach])
  assert.equal(first.pays, priceOf({ kind: 'pike', cm: 90 }))
  assert.equal(sellFrom(first.left, [pike]), null)
  assert.equal(sellFrom(bucket, [pike, pike]), null)
  assert.equal(sellFrom(bucket, [{ kind: 'pike', cm: 128 }]), null)
  assert.equal(sellFrom([], [roach]), null)
  assert.deepEqual(bucket, [roach, pike])
  const twins = sellFrom([roach, roach, pike], [roach, roach])!
  assert.deepEqual(twins.left, [pike])
  assert.equal(twins.pays, 2 * priceOf({ kind: 'roach', cm: 20 }))
})
