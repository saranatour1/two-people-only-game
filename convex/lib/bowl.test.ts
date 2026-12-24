import assert from 'node:assert/strict'
import { test } from 'node:test'
import { REFILL_MS, bowlOf, isFull } from './bowl.ts'
import { needsWashing } from './kitchen.ts'

const MINUTE = 60_000
const now = 1_000 * MINUTE
const ago = (minutes: number) => now - minutes * MINUTE

test('until dying arrives, there is only an empty bowl to wash up', () => {
  const home = { bowl: undefined, saladAt: ago(1), tempts: false }
  assert.equal(bowlOf(home, now), 'dirty')
  assert.equal(bowlOf({ ...home, tempts: true }, now), 'fresh')
  assert.equal(bowlOf({ ...home, tempts: true }, now + 200 * MINUTE), 'alive')
})

test('a clean bowl waits for you, however long it takes', () => {
  const home = { bowl: { clean: true }, saladAt: ago(500), tempts: true }
  assert.equal(bowlOf(home, now), 'clean')
  assert.equal(isFull('clean'), false)
})

test('she keeps it for a while, and brings it back full', () => {
  const home = {
    bowl: { fullAt: now + REFILL_MS },
    saladAt: ago(500),
    tempts: false,
  }
  assert.equal(bowlOf(home, now), 'away')
  assert.equal(bowlOf(home, now + REFILL_MS), 'fresh')
  // Nothing goes off as long as nobody can die of it.
  assert.equal(bowlOf(home, now + REFILL_MS + 30 * MINUTE), 'dirty')
  assert.equal(
    bowlOf({ ...home, tempts: true }, now + REFILL_MS + 30 * MINUTE),
    'smelly',
  )
})

test('plates and the pan make dishes', () => {
  assert.equal(needsWashing(), false)
  assert.equal(needsWashing({ dirty: true }), true)
  assert.equal(needsWashing({ greasy: true }), true)
})
