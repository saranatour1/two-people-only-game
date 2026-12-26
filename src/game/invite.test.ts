import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stopsWorking } from './invite.ts'

const MINUTE = 60_000

test('says how long an invite still works', () => {
  assert.equal(
    stopsWorking(24 * 60 * MINUTE, 0),
    'It stops working in 24 hours',
  )
  assert.equal(
    stopsWorking(24 * 60 * MINUTE - 2_000, 0),
    'It stops working in 24 hours',
  )
  assert.equal(stopsWorking(179 * MINUTE - 1, 0), 'It stops working in 2 hours')
  assert.equal(stopsWorking(90 * MINUTE, 0), 'It stops working in 90 minutes')
  assert.equal(stopsWorking(59.5 * MINUTE, 0), 'It stops working in 59 minutes')
  assert.equal(stopsWorking(1, 0), 'It stops working in 1 minute')
})
