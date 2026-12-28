import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RIDES } from '../../src/game/features/heidepark/rides.ts'
import type { Id } from '../_generated/dataModel'
import {
  DIARY,
  PLATFORMS,
  afterRide,
  isCoaster,
  rideAt,
} from '../lib/heidepark.ts'
import type { RideId } from '../lib/heidepark.ts'

const [mia, tom] = ['mia', 'tom'] as Array<Id<'users'>>
const NOW = 1_800_000_000_000
const gotOff = (
  by: Id<'users'>,
  now: number,
  ride: RideId = 'koloss',
  theirs: RideId | null = ride,
) => ({ by, now, ride, theirs })

test('two who get off at the same time rode together', () => {
  const first = afterRide({}, gotOff(mia, NOW))
  assert.equal(first?.together, false)
  const second = afterRide(first!.home, gotOff(tom, NOW + 900))
  assert.equal(second?.together, true)
  assert.equal(second?.tells, true)
})

test('the diary does not write down every round', () => {
  const again = afterRide(
    { last: { by: mia, at: NOW }, toldAt: NOW - 200_000 },
    gotOff(tom, NOW + 900),
  )
  assert.equal(again?.together, true)
  assert.equal(again?.tells, false)
})

test('a slower ride does not use up the line about the roller coaster', () => {
  const horses = afterRide(
    { last: { by: mia, at: NOW } },
    gotOff(tom, NOW + 900, 'karussell'),
  )
  assert.equal(horses?.tells, true)
  assert.equal(horses?.home.toldAt, undefined)
})

test('one after the other is not together, and neither are two rides', () => {
  const home = { last: { by: mia, at: NOW } }
  assert.equal(afterRide(home, gotOff(tom, NOW + 52_000))?.together, false)
  assert.equal(
    afterRide(home, gotOff(tom, NOW + 900, 'karussell', 'koloss'))?.together,
    false,
  )
  assert.equal(
    afterRide(home, gotOff(tom, NOW + 900, 'karussell', null))?.together,
    true,
  )
})

test('nobody gets off twice in a round', () => {
  assert.equal(
    afterRide({ last: { by: mia, at: NOW } }, gotOff(mia, NOW + 9_000)),
    null,
  )
})

test('every ride is where the browser draws it', () => {
  assert.deepEqual(
    RIDES.map(({ id }) => id).sort(),
    Object.keys(PLATFORMS).sort(),
  )
  for (const { id, groups, rows, spotOf, exit } of RIDES)
    for (let group = 0; group < groups; group++)
      for (let row = 0; row < rows; row++)
        for (const side of [0, 1] as const) {
          const seat = { group, row, side }
          for (const { x, z } of [spotOf(seat), exit(seat)])
            assert.equal(rideAt({ place: 'town', x, z }), id)
        }
  assert.equal(rideAt({ place: 'town', x: 0, z: 0 }), null)
  const { x, z } = RIDES[0].spotOf({ group: 0, row: 0, side: 0 })
  assert.equal(rideAt({ place: 'flat', x, z }), null)
})

test('only the roller coasters count as a roller coaster', () => {
  assert.deepEqual(
    RIDES.filter(({ detail }) => detail.toLowerCase().includes('coaster')).map(
      ({ id }) => id,
    ),
    RIDES.map(({ id }) => id).filter((id) => isCoaster(id as RideId)),
  )
  for (const write of Object.values(DIARY)) {
    const text = write({ name: 'Mia', partner: 'Tom' })
    assert.ok(text.includes('Mia and Tom'))
  }
})
