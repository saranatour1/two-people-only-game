import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ROWS } from '../rows/index.ts'
import { columnsIn } from './tables.ts'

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
    coordinates: ['position', 'thing', 'turn', 'userId', 'x', 'z'],
    items: ['count', 'itemId', 'place', 'position', 'userId'],
    levels: ['amount', 'measuredAt', 'name', 'position', 'userId'],
    notes: ['position', 'text', 'topic', 'userId', 'writtenAt'],
  })
})
