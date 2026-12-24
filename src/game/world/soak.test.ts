import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { forget, makeSoak, workOn } from './soak.ts'

/** A pet half a metre long, with the middle of its trunk 20 cm up. */
function pet() {
  const soak = makeSoak()
  soak.soakBox.value.set(-0.25, 2, 0.2, 0.15)
  return soak
}
/** How wet or foamy a place is, by its cell in the map. */
function shareAt(
  { shares }: ReturnType<typeof makeSoak>,
  { along, round }: { along: number; round: number },
  channel: 0 | 1,
) {
  const cell = Math.floor(round * 24) * 48 + Math.floor(along * 48)
  return shares[cell * 2 + channel]
}
const BACK = new Vector3(0, 0.28, 0)
const middle = { along: 0.5, round: 0.5 }
const shoulders = { along: 0.9, round: 0.5 }
const flank = { along: 0.5, round: 0.75 }

test('it gets wet where the shower is, and not at the other end', () => {
  const soak = pet()
  workOn(soak, BACK, 'wets', 1)
  assert.ok(shareAt(soak, middle, 0) > 0.9)
  assert.ok(shareAt(soak, shoulders, 0) < 0.1)
})

test('water runs down the side, and lather stays where it is rubbed in', () => {
  const soak = pet()
  workOn(soak, BACK, 'wets', 1)
  workOn(soak, BACK, 'foams', 1)
  assert.ok(shareAt(soak, flank, 0) > 0.3)
  assert.ok(shareAt(soak, flank, 1) < shareAt(soak, flank, 0) / 2)
})

test('rinsing takes the lather off and leaves it wet, a towel dries it', () => {
  const soak = pet()
  workOn(soak, BACK, 'foams', 2)
  workOn(soak, BACK, 'rinses', 2)
  assert.ok(shareAt(soak, middle, 1) < 0.1)
  assert.ok(shareAt(soak, middle, 0) > 0.9)
  workOn(soak, BACK, 'dries', 2)
  assert.ok(shareAt(soak, middle, 0) < 0.1)
})

test('the next bath starts with a clean coat', () => {
  const soak = pet()
  workOn(soak, BACK, 'wets', 1)
  forget(soak)
  assert.ok(soak.shares.every((share) => share === 0))
})
