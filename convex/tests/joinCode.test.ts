import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JOIN_CODE_LASTS_MS, isExpired } from '../lib/joinCode.ts'

const madeAt = Date.UTC(2026, 11, 26, 12)
const expiresAt = madeAt + JOIN_CODE_LASTS_MS

test('a code works until its time is up', () => {
  assert.equal(isExpired(expiresAt, madeAt), false)
  assert.equal(isExpired(expiresAt, expiresAt - 1), false)
  assert.equal(isExpired(expiresAt, expiresAt), true)
})

test('a code from before codes expired no longer works', () => {
  assert.equal(isExpired(undefined, madeAt), true)
  assert.equal(isExpired(null, madeAt), true)
})
