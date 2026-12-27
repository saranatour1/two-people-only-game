import assert from 'node:assert/strict'
import { test } from 'node:test'
import { afterAnswer } from './last-answer.ts'

const kept = { key: 'town', data: ['Anna'] }

test('keeps the last answer when the server fails', () => {
  assert.equal(afterAnswer(kept, 'town', { status: 'error' }), kept)
})

test('takes the next answer after a failure', () => {
  const state = { status: 'success', data: ['Ben'] } as const
  assert.deepEqual(afterAnswer(kept, 'town', { ...state, data: ['Ben'] }), {
    key: 'town',
    data: ['Ben'],
  })
})

test('never shows the answer to another question, or one from before a skip', () => {
  assert.equal(afterAnswer(kept, 'forum', { status: 'error' }), null)
  assert.equal(afterAnswer(kept, null, { status: 'pending' }), null)
})
