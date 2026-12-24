import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  LATE_AFTER_MS,
  PROMPT_BEFORE_TRUSTED,
  PROMPT_WITHIN_MS,
  newDelays,
  newDelivery,
} from './delivery.ts'

const PROMPT_MS = 200

test('Convex is trusted until something comes late', () => {
  const delivery = newDelivery()
  assert.equal(delivery.isLate(), false)
  delivery.took(PROMPT_MS)
  delivery.hasWaited(LATE_AFTER_MS)
  assert.equal(delivery.isLate(), false)
  delivery.hasWaited(LATE_AFTER_MS + 1)
  assert.equal(delivery.isLate(), true)
})

test('one prompt answer is not enough to trust it again', () => {
  const delivery = newDelivery()
  delivery.fail()
  for (let i = 1; i < PROMPT_BEFORE_TRUSTED; i++) {
    delivery.took(PROMPT_MS)
    assert.equal(delivery.isLate(), true)
  }
  delivery.took(PROMPT_MS)
  assert.equal(delivery.isLate(), false)
})

test('a late answer in between starts the count anew', () => {
  const delivery = newDelivery()
  delivery.fail()
  delivery.took(PROMPT_MS)
  delivery.took(PROMPT_MS)
  delivery.took(LATE_AFTER_MS + 1)
  delivery.took(PROMPT_MS)
  delivery.took(PROMPT_MS)
  assert.equal(delivery.isLate(), true)
})

test('a step has half the time, because it goes one way', () => {
  const delivery = newDelivery()
  delivery.cameLater(LATE_AFTER_MS / 2)
  assert.equal(delivery.isLate(), false)
  delivery.cameLater(LATE_AFTER_MS / 2 + 1)
  assert.equal(delivery.isLate(), true)
})

test('it does not go back and forth when Convex is almost late', () => {
  const delivery = newDelivery()
  delivery.fail()
  for (let i = 0; i < 20; i++) delivery.took(PROMPT_WITHIN_MS + 1)
  assert.equal(delivery.isLate(), true)
})

test('clocks that differ do not make a step late', () => {
  const delayOf = newDelays()
  const clocksDifferByMs = 90_000
  assert.equal(delayOf(clocksDifferByMs + 200, 0), 0)
  assert.equal(delayOf(clocksDifferByMs + 180, 1_000), 0)
  assert.equal(delayOf(clocksDifferByMs + 1_480, 2_000), 1_300)
})

test('a computer with another clock is only late for a minute', () => {
  const delayOf = newDelays()
  delayOf(200, 0)
  assert.equal(delayOf(5_200, 1_000), 5_000)
  assert.equal(delayOf(5_200, 61_000), 0)
})
