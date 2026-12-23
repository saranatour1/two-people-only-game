import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keepSame } from './keep-same.ts'

type Parts = { sleep: { at: number } | null; trash: { pieces: Array<string> } }

test('keeps the parts that say the same, and only those', () => {
  const settle = keepSame<Parts>()
  const first = settle({ sleep: { at: 1 }, trash: { pieces: ['foil'] } })
  const second = settle({ sleep: { at: 2 }, trash: { pieces: ['foil'] } })
  assert.equal(second.trash, first.trash)
  assert.deepEqual(second.sleep, { at: 2 })
  const third = settle({ sleep: null, trash: { pieces: [] } })
  assert.equal(third.sleep, null)
  assert.deepEqual(third.trash, { pieces: [] })
})

test('gives the same answer for the same question', () => {
  const settle = keepSame<Parts>()
  const answer = { sleep: null, trash: { pieces: [] } }
  assert.equal(settle(answer), settle(answer))
})
