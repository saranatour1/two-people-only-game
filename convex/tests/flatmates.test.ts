import assert from 'node:assert/strict'
import { test } from 'node:test'
import { waitingLongest } from '../lib/flatmates.ts'

const now = Date.UTC(2026, 11, 26, 12)
const search = (userId: string, _creationTime: number, endsAt = now + 1) =>
  ({ userId, _creationTime, endsAt }) as unknown as Parameters<
    typeof waitingLongest
  >[0][number]
const me = { userId: 'me', former: [], now }

test('whoever has waited longest is next', () => {
  const searches = [search('late', 2), search('early', 1)]
  assert.equal(waitingLongest(searches, me)?.userId, 'early')
})

test('nobody is matched with themselves', () => {
  assert.equal(waitingLongest([search('me', 1)], me), undefined)
})

test('whoever closed the page without a goodbye is not matched', () => {
  assert.equal(waitingLongest([search('gone', 1, now)], me), undefined)
})

test('two who lived together before are not matched again', () => {
  const searches = [search('ex', 1), search('new', 2)]
  const found = waitingLongest(searches, { ...me, former: ['ex'] })
  assert.equal(found?.userId, 'new')
})
