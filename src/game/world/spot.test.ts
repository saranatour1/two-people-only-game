import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nearestSpot, spotToUse } from './spot.ts'
import type { Spot } from './spot.ts'

const spot = (id: string, x: number, more: Partial<Spot> = {}): Spot => ({
  id,
  x,
  z: 0,
  y: 0,
  label: id,
  run: () => {},
  ...more,
})
const you = { x: 0, z: 0 }

test('the closest thing within reach has the key', () => {
  const spots = [
    spot('far', 1),
    spot('near', 0.5),
    spot('gone', 0.1, { reach: 0 }),
  ]
  assert.equal(nearestSpot(spots, you, 2)?.id, 'near')
  assert.equal(nearestSpot(spots, { x: 9, z: 0 }, 2), null)
})

test('a rank counts for the whole group, before how close it is', () => {
  const hands = [
    spot('hug', 0.5, { group: 'partner' }),
    spot('let-go', 0.6, { group: 'partner', rank: -1 }),
  ]
  assert.equal(nearestSpot([...hands, spot('door', 1.5)], you, 2)?.id, 'door')
  assert.equal(nearestSpot(hands, you, 2)?.id, 'hug')
  const offered = spot('take', 1.5, { rank: 1 })
  assert.equal(nearestSpot([...hands, offered], you, 2)?.id, 'take')
})

test('a partner in the way does not take the key from what you look at', () => {
  const toward = { x: 0, z: 0, turn: Math.PI / 2 }
  const away = { ...toward, turn: -Math.PI / 2 }
  const aside = { ...toward, turn: 0 }
  const hug = spot('hug', 0.6, { group: 'partner' })
  const use = (you: typeof toward, ...spots: Array<Spot>) =>
    spotToUse(spots, you, 2)?.id
  assert.equal(use(toward, hug, spot('tuna', 1.2)), 'tuna')
  assert.equal(use(toward, hug, spot('tuna', -1.2)), 'hug')
  assert.equal(use(away, hug, spot('tuna', -1.2)), 'tuna')
  assert.equal(use(aside, hug, spot('tuna', -1.2)), 'tuna')
  assert.equal(use(away, hug), 'hug')
  assert.equal(use(toward, hug, spot('far', 5)), 'hug')
})

test('what your partner offers you comes before the things around you', () => {
  const you = { x: 0, z: 0, turn: Math.PI / 2 }
  const door = spot('door', 1.2)
  const take = spot('take', 0.6, { group: 'partner', rank: 1 })
  assert.equal(spotToUse([take, door], you, 2)?.id, 'take')
  const hugBack = spot('hug', 0, { group: 'partner' })
  assert.equal(spotToUse([hugBack, door], you, 2)?.id, 'hug')
})
