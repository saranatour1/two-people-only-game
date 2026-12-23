import assert from 'node:assert/strict'
import { test } from 'node:test'
import { linesOf, totalOf, without } from './store.ts'

test('a basket lists each thing once', () => {
  const lines = linesOf(['tuna', 'kibble', 'tuna'])
  assert.deepEqual(
    lines.map(({ ware, count }) => [ware.id, count]),
    [
      ['tuna', 2],
      ['kibble', 1],
    ],
  )
})

test('the total counts every piece, and nothing the shop does not sell', () => {
  assert.equal(totalOf(['tuna', 'kibble', 'tuna']), 7 + 4 + 7)
  assert.equal(totalOf(['egg', 'tuna']), 2 + 7)
  assert.equal(totalOf(['unicorn']), 0)
  assert.equal(totalOf([]), 0)
})

test('putting back takes out one, and leaves the rest alone', () => {
  assert.deepEqual(without(['tuna', 'kibble', 'tuna'], 'tuna'), [
    'tuna',
    'kibble',
  ])
  assert.deepEqual(without(['tuna'], 'kibble'), ['tuna'])
})
