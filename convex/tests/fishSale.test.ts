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

test('a shift pays better than a bucket of fish, and feeding the pet is worth it', () => {
  const all = Array.from({ length: 8_000 }, (_, index) =>
    catchOf({
      by: 'anna',
      water: 'meadow',
      power: 1,
      at: index * 400_009,
      fly: true,
      map: true,
      boilies: true,
      clean: 3,
    }),
  ).filter(({ kind }) => !kindOf(kind).junk)
  const usual = all.reduce((sum, fish) => sum + priceOf(fish), 0) / all.length
  assert.ok(usual > 3 && usual < 10, `€${usual}`)
  const [, cafe] = SHIFTS
  const FASTEST_CATCH_IN_PRACTICE_MS = 25_000
  const perShift = (cafe.durationMs / FASTEST_CATCH_IN_PRACTICE_MS) * usual
  assert.ok(perShift < 0.9 * cafe.pay, `€${perShift} in one café shift`)
  assert.ok(priceOf({ kind: 'perch', cm: 30 }) < FOODS[0].price)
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
