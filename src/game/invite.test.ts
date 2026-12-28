import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { PET_LOOKS } from '../../convex/lib/petLooks.ts'
import { codeFrom, inviteAt, stopsWorking } from './invite.ts'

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

test('an invite that was open closes when its time is up', () => {
  const open = {
    status: 'open',
    expiresAt: 5,
    petName: 'Biscuit',
    hostName: 'Anna',
    look: 'tabby',
  } as const
  assert.equal(inviteAt(open, 4), open)
  assert.deepEqual(inviteAt(open, 5), { status: 'expired' })
  assert.deepEqual(inviteAt({ status: 'full' }, 5), { status: 'full' })
  assert.equal(inviteAt(undefined, 5), undefined)
})

test('finds the code in links of today and of before, and alone', () => {
  assert.equal(
    codeFrom('https://two-people-only.online/join/ab12-cd34'),
    'ab12-cd34',
  )
  assert.equal(
    codeFrom('https://two-people-only.online/?join=ab12-cd34'),
    'ab12-cd34',
  )
  assert.equal(codeFrom(' ab12-cd34 '), 'ab12-cd34')
})

test('has a preview picture for every pet', () => {
  for (const { id } of PET_LOOKS)
    assert.ok(
      existsSync(new URL(`../../public/invites/${id}.jpg`, import.meta.url)),
      id,
    )
})
