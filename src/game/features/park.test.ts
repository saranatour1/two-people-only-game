import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OPEN_SHIFTS, isParked } from '../../../convex/lib/parked.ts'
import type { Additions } from './feature.ts'
import { park } from './park.ts'

const added: Additions = {
  spots: [],
  scenes: { town: 'door' },
  notice: 'New',
  apps: [],
  pins: [],
  icon: null,
  sheet: 'open',
}

test('a parked feature leaves nothing to press', () => {
  assert.deepEqual(park('tax', added, false), {})
  assert.deepEqual(Object.keys(park('museum', added, false)), [
    'scenes',
    'blocks',
  ])
  assert.deepEqual(park('milestones', added, false), { notice: 'New' })
})

test('it stays while money is on its way, and lets you out of its rooms', () => {
  const owed = { ...added, pending: true }
  assert.equal(park('benefits', owed, false), owed)
  assert.equal(park('museum', added, true), added)
})

test('what the two of you need is never parked', () => {
  for (const name of ['favourite', 'care', 'trash', 'store', 'kitchen'])
    assert.equal(isParked(name), false)
  assert.deepEqual(
    OPEN_SHIFTS.map(({ id }) => id),
    ['flyers', 'cafe', 'luggage'],
  )
})
