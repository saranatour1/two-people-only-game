import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CAT_SKIPS_LAPS_MS,
  DOG_LOVES_BOX_FOR_MS,
  prefersBox,
  sitsInBox,
} from '../lib/box.ts'

const DAY = 24 * 60 * 60_000

test('a cat never gets tired of a box, and a dog does', () => {
  assert.ok(sitsInBox('cat', 0, 0))
  assert.ok(sitsInBox('cat', 0, 7 * DAY))
  assert.ok(sitsInBox('dog', 0, DOG_LOVES_BOX_FOR_MS - 1))
  assert.ok(!sitsInBox('dog', 0, DOG_LOVES_BOX_FOR_MS))
})

test('laps have to wait while the box is new', () => {
  assert.ok(prefersBox('cat', 0, CAT_SKIPS_LAPS_MS - 1))
  assert.ok(!prefersBox('cat', 0, CAT_SKIPS_LAPS_MS))
  assert.ok(!prefersBox('dog', 0, DOG_LOVES_BOX_FOR_MS))
})
