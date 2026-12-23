import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OPEN_SHIFTS, begunIn, isParked } from '../../../convex/lib/parked.ts'
import type { Additions } from './feature.ts'
import { isAwake, park } from './park.ts'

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

test('a parked feature sleeps until something is under way in it', () => {
  const at = (
    place: 'flat' | 'town' | 'museum',
    begun: Array<string> = [],
  ) => ({
    place,
    house: { begun },
  })
  assert.equal(isAwake('tax', at('flat')), false)
  assert.equal(isAwake('tax', at('flat', ['tax'])), true)
  assert.equal(isAwake('forum', at('town')), false)
  // Its door is still in the street.
  assert.equal(isAwake('museum', at('flat')), false)
  assert.equal(isAwake('museum', at('town')), true)
  assert.equal(isAwake('museum', at('museum')), true)
})

test('money and papers that are not finished keep a feature going', () => {
  const [mia, leo] = ['mia', 'leo'] as Array<never>
  assert.deepEqual(begunIn({}), [])
  assert.deepEqual(begunIn({ benefits: { papers: {} }, tax: {} }), [])
  const paper = { state: 'granted', by: mia, answerAt: 0, endsAt: 100 } as const
  const paid = (nextAt: number) => ({
    benefits: { papers: { wohngeld: { ...paper, nextAt } } },
  })
  assert.deepEqual(begunIn(paid(50)), ['benefits'])
  assert.deepEqual(begunIn(paid(100)), [])
  const bill = { amount: 40, at: 0 }
  assert.deepEqual(begunIn({ insurance: { players: { [mia]: { bill } } } }), [
    'insurance',
  ])
  const residents = [mia, leo]
  const card = (permits: Array<never>) =>
    begunIn({ residents, offices: { readyAt: 5, permits } })
  assert.deepEqual(card([mia]), ['offices'])
  assert.deepEqual(card([mia, leo]), [])
})
