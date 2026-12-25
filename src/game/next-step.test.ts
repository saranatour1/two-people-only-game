import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STARTING_NEEDS } from '../../convex/lib/catalog.ts'
import { nextStep } from './next-step.ts'
import type { House, Me } from './types'
import type { Spot } from './world/spot'

type Asked = Parameters<typeof nextStep>[0]

const spots = [
  'computer',
  'boxes',
  'parcel-tuna',
  'parcel-stew',
  'kitchen-cupboard',
].map((id) => ({ id, x: 0, z: 0 }) as Spot)

function labelOf({
  house,
  ...asked
}: Partial<Asked> & { house?: Partial<House> } = {}) {
  const home = {
    me: { _id: 'mia' } as Me,
    house: {
      petName: 'Pixel',
      learned: [],
      deliveries: [],
      wallet: 100,
      needs: {
        food: { level: STARTING_NEEDS.food, at: 0 },
        fun: { level: STARTING_NEEDS.fun, at: 0 },
      },
      players: [{ _id: 'mia', online: true, shift: null }],
      ...house,
    } as unknown as House,
  }
  return nextStep({
    home,
    place: 'flat',
    carrying: null,
    parcels: [],
    away: {},
    atPost: [],
    spots,
    ...asked,
  })?.label
}
const needs = (food: number) => ({
  food: { level: food, at: 0 },
  fun: { level: STARTING_NEEDS.fun, at: 0 },
})

test('a new home is sent to the computer for food', () => {
  assert.equal(labelOf(), 'Buy some food')
})

test('nobody is sent to buy food that is already there', () => {
  assert.equal(labelOf({ parcels: [['tuna', 1]] }), 'Pick up the food')
  assert.equal(labelOf({ away: { tuna: 1 } }), 'Get the food')
  assert.equal(labelOf({ atPost: ['tuna'] }), 'Play with Pixel')
})

test('food the pet refused does not count', () => {
  const house = { learned: [{ itemId: 'tuna', verdict: 'no' as const }] }
  assert.equal(labelOf({ house, parcels: [['tuna', 1]] }), 'Buy some food')
  assert.equal(labelOf({ house, away: { tuna: 1 } }), 'Buy some food')
  assert.equal(labelOf({ house, atPost: ['tuna'] }), 'Buy some food')
})

test('a cooked meal or a fish is a meal too', () => {
  assert.equal(labelOf({ house: { needs: needs(70) } }), 'Play with Pixel')
})
