import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PetPlace } from '../lib/pet.ts'
import { petPlace, petPlaceWithout, requirePet } from '../lib/pet.ts'

type Lap = Extract<PetPlace, { at: 'lap' }>
const me = 'me' as Lap['userId']
const partner = 'partner' as Lap['userId']

test('a pet with no place stored is in the flat', () => {
  assert.deepEqual(petPlace({}), { at: 'flat' })
})

test('it can be fed in the flat and on a lap, and nowhere else', () => {
  const petName = 'Mochi'
  requirePet({ petName })
  requirePet({ petName, petAt: { at: 'flat' } })
  requirePet({ petName, petAt: { at: 'lap', userId: me } })
  const away: Array<PetPlace> = [
    { at: 'out', userId: me },
    { at: 'lost' },
    { at: 'grandma' },
  ]
  for (const petAt of away)
    assert.throws(() => requirePet({ petName, petAt }), /Mochi/)
})

test('it comes back only from the person who moves out', () => {
  for (const at of ['lap', 'out'] as const) {
    assert.deepEqual(petPlaceWithout({ at, userId: me }, me), { at: 'flat' })
    assert.deepEqual(petPlaceWithout({ at, userId: partner }, me), {
      at,
      userId: partner,
    })
  }
  assert.deepEqual(petPlaceWithout({ at: 'lost' }, me), { at: 'lost' })
  assert.equal(petPlaceWithout(undefined, me), undefined)
})
