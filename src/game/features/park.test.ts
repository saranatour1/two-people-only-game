import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isParked } from '../../../convex/lib/parked.ts'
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
})

test('it stays while money is on its way, and lets you out of its rooms', () => {
  const owed = { ...added, pending: true }
  assert.equal(park('tax', owed, false), owed)
  assert.equal(park('offices', added, true), added)
})

test('what the two of you need is never parked', () => {
  for (const name of [
    'favourite',
    'care',
    'trash',
    'store',
    'kitchen',
    'milestones',
    'museum',
    'insurance',
    'air',
  ])
    assert.equal(isParked(name), false)
})

test('a parked feature sleeps', () => {
  assert.equal(isAwake('forum', { place: 'flat' }), false)
  assert.equal(isAwake('forum', { place: 'town' }), false)
})

test('a feature is off until its evening, and what stands in town stays', () => {
  const house = (...arrived: Array<string>) => ({ arrived })
  assert.equal(offName('doner', house()), 'doner')
  assert.equal(offName('doner', house('doner')), null)
  assert.equal(offName('benefits', house('offices')), null)
  assert.equal(offName('forum', house('forum')), 'forum')
  assert.equal(offName('museum', house()), null)
  assert.equal(offName('insurance', house()), null)
  assert.equal(offName('air', house()), null)
  assert.equal(offName('kitchen', house()), null)
  assert.deepEqual(Object.keys(park('driving', added, false)), [
    'scenes',
    'blocks',
  ])
  const at = (place: 'flat' | 'town') => ({ place })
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
