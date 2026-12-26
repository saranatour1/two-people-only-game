import assert from 'node:assert/strict'
import { test } from 'node:test'
import { boxesOf, addToSupplies } from '../lib/catalog.ts'
import {
  receiptLines,
  receiptText,
  totalOf,
  withoutLastOf,
} from '../lib/store.ts'

test('a basket lists each thing once', () => {
  const lines = receiptLines(['tuna', 'kibble', 'tuna'])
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
  assert.deepEqual(withoutLastOf(['tuna', 'kibble', 'tuna'], 'tuna'), [
    'tuna',
    'kibble',
  ])
  assert.deepEqual(withoutLastOf(['tuna'], 'kibble'), ['tuna'])
})

test('a list names each thing once, and says how many', () => {
  assert.equal(
    receiptText(['tuna', 'kibble', 'tuna'], 'cat'),
    '2 × Tinned tuna, Corner shop kibble',
  )
  assert.equal(receiptText(['unicorn'], 'cat'), '')
})

test('what was ordered together comes in one box', () => {
  const [a, b, c] = ['tuna', 'tuna', 'wand'].map((itemId, index) => ({
    id: index < 2 ? 'first' : 'second',
    itemId,
  }))
  assert.deepEqual(boxesOf([a, c, b]), [[a, b], [c]])
  assert.deepEqual(boxesOf([]), [])
})

test('all of a box is added to what is there already', () => {
  const had = { tuna: 1, wand: 1 }
  assert.deepEqual(addToSupplies(had, ['tuna', 'kibble', 'tuna']), {
    tuna: 3,
    wand: 1,
    kibble: 1,
  })
  assert.deepEqual(had, { tuna: 1, wand: 1 })
})
