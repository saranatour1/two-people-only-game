import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isCutShort } from './cut-short.ts'

test('a page in view says hello again when another one hides or closes', () => {
  assert.equal(isCutShort(600_000, 60_000, false), true)
  assert.equal(isCutShort(600_000, null, false), true)
})

test('a hidden page only speaks up once you are offline', () => {
  assert.equal(isCutShort(600_000, 330_000, true), false)
  assert.equal(isCutShort(330_000, null, true), true)
})

test('saying hello never makes a page say it again', () => {
  assert.equal(isCutShort(null, 600_000, false), false)
  assert.equal(isCutShort(60_000, 600_000, false), false)
  assert.equal(isCutShort(600_000, 600_000, false), false)
  assert.equal(isCutShort(null, null, false), false)
})
