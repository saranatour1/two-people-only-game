import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backUp, isSame, restore } from './backups.ts'

const KEPT = {
  jailUntil: 5,
  deadUntil: undefined,
  offences: [
    { kind: 'steal', at: 1 },
    { kind: 'paint', at: 2 },
  ],
  people: { known: { 'baker.1': { likes: 3, gifted: true }, 7: { likes: 0 } } },
  obsessions: { obsession: 'trams', pieces: {} },
  favourite: { arrived: [] },
  police: { cell: { until: 3, notes: [1, 0, 2] } },
  death: undefined,
}

test('gives back exactly what was backed up', () => {
  assert.deepEqual(restore(backUp(KEPT)), JSON.parse(JSON.stringify(KEPT)))
})

test('keeps one plain value in each row', () => {
  for (const row of backUp(KEPT))
    assert.ok(row.empty !== undefined || typeof row.value !== 'object')
})

test('has nothing to keep for somebody who has nothing', () => {
  assert.deepEqual(backUp({ care: undefined }), [])
  assert.deepEqual(restore([]), {})
})

test('compares what is kept, in any order', () => {
  assert.ok(
    isSame({ a: 1, b: { c: [2], d: undefined } }, { b: { c: [2] }, a: 1 }),
  )
  assert.ok(isSame(null, {}))
  assert.ok(!isSame({ a: [1, 2] }, { a: [2, 1] }))
  assert.ok(!isSame({ a: 1 }, undefined))
})
