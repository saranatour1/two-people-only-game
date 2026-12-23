import assert from 'node:assert/strict'
import { test } from 'node:test'
import { birdsAt, cricketsAt, owlsAt, strokesBetween } from './hours.ts'

test('birds sing by day and most of all in the morning', () => {
  assert.equal(birdsAt(0), 0)
  assert.ok(birdsAt(6) > birdsAt(13))
  assert.ok(birdsAt(13) > 0)
})

test('crickets and owls have the night', () => {
  assert.equal(cricketsAt(13), 0)
  assert.equal(cricketsAt(1), 1)
  assert.equal(cricketsAt(20.9), 0)
  assert.equal(owlsAt(13), 0)
  assert.ok(owlsAt(23) > 0)
})

test('the bell strikes once an hour, as a clock counts', () => {
  assert.equal(strokesBetween(11.99, 12.01), 12)
  assert.equal(strokesBetween(12.01, 12.02), 0)
  assert.equal(strokesBetween(12.99, 13), 1)
  assert.equal(strokesBetween(7.9, 8), 8)
})

test('the bell is quiet at night', () => {
  assert.equal(strokesBetween(23.99, 0.01), 0)
  assert.equal(strokesBetween(2.99, 3.01), 0)
})

test('few birds sing in the cold, and few in the rain', () => {
  assert.ok(birdsAt(13, { cold: true }) < birdsAt(13))
  assert.ok(birdsAt(13, { rain: 1 }) < birdsAt(13))
  assert.equal(birdsAt(0, { cold: true }), 0)
})
