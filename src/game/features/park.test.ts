import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OPEN_SHIFTS, begunIn, isParked } from '../../../convex/lib/parked.ts'
import type { Additions } from './feature.ts'
import { isAwake, offName, park } from './park.ts'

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
  assert.deepEqual(park('forum', added, false), {})
  assert.deepEqual(Object.keys(park('museum', added, false)), [
    'scenes',
    'blocks',
  ])
  assert.deepEqual(park('milestones', added, false), { notice: 'New' })
})

test('it stays while money is on its way, and lets you out of its rooms', () => {
  const owed = { ...added, pending: true }
  assert.equal(park('insurance', owed, false), owed)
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
  assert.equal(isAwake('insurance', at('flat')), false)
  assert.equal(isAwake('insurance', at('flat', ['insurance'])), true)
  assert.equal(isAwake('forum', at('town')), false)
  // Its door is still in the street.
  assert.equal(isAwake('museum', at('flat')), false)
  assert.equal(isAwake('museum', at('town')), true)
  assert.equal(isAwake('museum', at('museum')), true)
})

test('money and papers that are not finished keep a feature going', () => {
  const [mia] = ['mia'] as Array<never>
  assert.deepEqual(begunIn({}), [])
  const bill = { amount: 40, at: 0 }
  assert.deepEqual(begunIn({ insurance: { players: { [mia]: { bill } } } }), [
    'insurance',
  ])
})

test('a feature is off until its evening, and what stands in town stays', () => {
  const house = (...arrived: Array<string>) => ({ arrived })
  assert.equal(offName('doner', house()), 'doner')
  assert.equal(offName('doner', house('doner')), null)
  assert.equal(offName('benefits', house('offices')), null)
  // Parked, whatever arrives.
  assert.equal(offName('museum', house('museum')), 'museum')
  // Always there.
  assert.equal(offName('kitchen', house()), null)
  assert.deepEqual(Object.keys(park('driving', added, false)), [
    'scenes',
    'blocks',
  ])
  // The car is drawn before anybody may drive it. The offices only ask in town.
  const at = (place: 'flat' | 'town') => ({ place, house: { begun: [] } })
  assert.equal(isAwake('driving', at('flat')), true)
  assert.equal(isAwake('offices', at('flat')), false)
  assert.equal(isAwake('offices', at('town')), true)
  assert.equal(isAwake('benefits', at('town')), false)
})

test('the tax return comes with the offices, and one under way is finished', () => {
  const house = (...arrived: Array<string>) => ({ arrived })
  assert.equal(isParked('tax'), false)
  assert.equal(offName('tax', house()), 'tax')
  assert.equal(offName('tax', house('offices')), null)
  assert.deepEqual(Object.keys(park('tax', added, false)), ['scenes'])
  const owed = { ...added, pending: true }
  assert.equal(park('tax', owed, false), owed)
})
