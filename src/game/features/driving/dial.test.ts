import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DIAL, angleAt, gearSign, kmhOf } from './dial.ts'
import { TOP_SPEEDS } from './drive.ts'

test('top speed reads 50 and stays on the dial', () => {
  const kmh = kmhOf(TOP_SPEEDS.street)
  assert.equal(Math.round(kmh), 50)
  assert.ok(kmh < DIAL.most)
  assert.equal(kmhOf(-2), kmhOf(2))
})

test('the needle runs from one end of the dial to the other and no further', () => {
  assert.equal(angleAt(0), -120)
  assert.equal(angleAt(30), 0)
  assert.equal(angleAt(60), 120)
  assert.equal(angleAt(200), 120)
})

test('it shows neutral, reverse and the gears from one', () => {
  assert.equal(gearSign(0, 0), 'N')
  assert.equal(gearSign(-2, 0), 'R')
  assert.equal(gearSign(3, 0), '1')
  assert.equal(gearSign(12, 2), '3')
})
