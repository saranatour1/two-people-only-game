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
  people: {
    known: {
      'baker.1': { likes: 3, gifted: true },
      7: { likes: 0 },
      'odd [0] %.é': { likes: 1 },
      '': { likes: 2 },
    },
  },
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
    assert.ok(row.emptyAs !== undefined || typeof row.value !== 'object')
})

test('gives every value a name you can read', () => {
  assert.deepEqual(
    backUp({ sleep: { energy: { level: 40 } }, offences: [{ kind: 'steal' }] }),
    [
      { name: 'sleep.energy.level', value: 40 },
      { name: 'offences[0].kind', value: 'steal' },
    ],
  )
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

test('keeps names that every object already has', () => {
  const kept = { known: { constructor: { likes: 1 }, toString: { likes: 2 } } }
  assert.deepEqual(restore(backUp(kept)), kept)
})
