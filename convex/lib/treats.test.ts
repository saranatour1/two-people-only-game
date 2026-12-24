import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GenericId } from 'convex/values'
import { HOLD_AGAIN_MS, HOLD_MS } from './care.ts'
import { TREATS, findItem } from './catalog.ts'
import { worth } from './favourite.ts'
import { PET_FOOD } from './kitchen.ts'
import { grabbed } from './sleepwalk.ts'
import {
  AGAIN_MS,
  EMPTY_AFTER_MS,
  isEmpty,
  offered,
  refuses,
  tubeAt,
} from './treats.ts'

const ANNA = 'anna' as GenericId<'users'>
const BEN = 'ben' as GenericId<'users'>
const NOW = 1_000_000

test('treats are no food for the bowl, and keep without a fridge', () => {
  for (const { id } of TREATS) {
    assert.equal(findItem(id)?.kind, 'treat')
    assert.match(PET_FOOD[id], /cupboard|pantry/)
    assert.equal(
      grabbed({ [id]: 3 }, [], () => 0),
      null,
    )
  }
})

test('holding it out goes on for as long as the browser says so', () => {
  const tube = offered({}, ANNA, NOW)
  const later = offered({ tube }, ANNA, NOW + HOLD_AGAIN_MS)
  assert.equal(later.since, NOW)
  assert.ok(tubeAt({ tube: later }, NOW + HOLD_MS + 1))
  assert.equal(tubeAt({ tube }, NOW + HOLD_MS + 1), null)
  // After a break it starts from the beginning.
  assert.equal(
    offered({ tube }, ANNA, NOW + HOLD_MS + 1).since,
    NOW + HOLD_MS + 1,
  )
})

test('it licks one tube at a time', () => {
  const tube = offered({}, ANNA, NOW)
  assert.equal(refuses({ tube }, ANNA, NOW), null)
  assert.equal(refuses({ tube }, BEN, NOW), 'busy')
  assert.equal(refuses({ tube }, BEN, NOW + HOLD_MS + 1), null)
})

test('after one it wants no other for a while, whoever holds it', () => {
  const care = { treatedAt: NOW }
  for (const who of [ANNA, BEN]) {
    assert.equal(refuses(care, who, NOW + AGAIN_MS - 1), 'again')
    assert.equal(refuses(care, who, NOW + AGAIN_MS), null)
  }
  assert.equal(refuses({ crossUntil: NOW + 1 }, ANNA, NOW), 'cross')
})

test('nobody empties a tube at once, or that of the other one', () => {
  const care = { tube: offered({}, ANNA, NOW) }
  for (const species of ['cat', 'dog'] as const) {
    assert.equal(isEmpty(care, ANNA, species, NOW + 500), false)
    const done = NOW + EMPTY_AFTER_MS[species]
    assert.equal(isEmpty(care, ANNA, species, done), true)
    assert.equal(isEmpty(care, BEN, species, done), false)
  }
})

test('love cannot be bought: the third tube of an evening is for nothing', () => {
  assert.ok(worth('licked', 1) > 0)
  assert.equal(worth('licked', 3), worth('licked', 2))
  // Less than one meal that it loves.
  assert.ok(worth('licked', 99) < worth('loved', 1))
})
