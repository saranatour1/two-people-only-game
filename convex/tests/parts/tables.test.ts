import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ROWS } from '../../lib/rows/index.ts'
import { columnsIn, homesOfFacts } from '../../lib/parts/tables.ts'

test('the five tables of a home stay narrow, whatever a part stores', () => {
  assert.deepEqual(columnsIn(Object.keys(ROWS)), {
    activities: [
      'endsAt',
      'kind',
      'name',
      'position',
      'startedAt',
      'status',
      'userId',
    ],
    coordinates: ['thing', 'turn', 'userId', 'x', 'z'],
    items: ['count', 'itemId', 'place', 'position', 'userId'],
    levels: ['amount', 'measuredAt', 'name', 'position', 'userId'],
    notes: ['position', 'text', 'topic', 'userId', 'writtenAt'],
  })
})

test('every fact stays where it is stored, or old rows are misread', (t) => {
  t.assert.fileSnapshot(
    homesOfFacts(),
    `${import.meta.dirname}/facts.snapshot.txt`,
    { serializers: [(facts) => `${facts.join('\n')}\n`] },
  )
})
