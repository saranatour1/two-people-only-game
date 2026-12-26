import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Id } from '../_generated/dataModel'
import { movedLine, writerOf } from '../lib/diary.ts'

const anna = 'anna' as Id<'users'>

test('an old line and a new one name the same writer', () => {
  assert.equal(writerOf({ by: anna }), anna)
  assert.equal(writerOf({ userId: anna }), anna)
  assert.equal(writerOf({}), undefined)
})

test('moves only lines that still have the old field', () => {
  assert.deepEqual(movedLine({ by: anna }), { userId: anna, by: undefined })
  assert.equal(movedLine({ userId: anna }), undefined)
  assert.equal(movedLine({}), undefined)
})
