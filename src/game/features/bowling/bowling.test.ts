import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PLACES } from '../../../../convex/lib/bowling.ts'
import { covers } from '../toes/stub.ts'
import { aimAt, begin, powerAt, press, stepAside } from './aim.ts'
import { LEVEL, SEATS, standFor } from './places.ts'
import { marksOf, outcomeOf, resultOf } from './says.ts'

const isFree = ({ x, z }: { x: number; z: number }) => {
  const { bounds, blocks } = LEVEL
  return (
    x > bounds.minX + 0.26 &&
    x < bounds.maxX - 0.26 &&
    z > bounds.minZ + 0.26 &&
    z < bounds.maxZ - 0.26 &&
    !blocks.some((block) => covers(block, x, z))
  )
}

test('nobody comes in, stands at the lane or gets up inside a thing', () => {
  assert.ok(isFree(LEVEL.start))
  assert.ok(isFree({ ...LEVEL.start, x: LEVEL.start.x + 0.9 }))
  for (let place = 0; place < PLACES; place++)
    assert.ok(isFree(standFor(place)), `${place}`)
  for (const { id, leave } of SEATS) assert.ok(leave.some(isFree), id)
})

test('the first press keeps the direction, the second one throws', () => {
  const start = begin(6, 0)
  const aimed = press(start, 400)
  assert.ok(!('power' in aimed))
  assert.equal(aimAt(aimed, 5_000), aimAt(start, 400))
  const thrown = press(aimed, 1_000)
  assert.ok('power' in thrown)
  assert.equal(thrown.power, powerAt(aimed, 1_000))
})

test('you step aside only before you aim, and not off the lane', () => {
  assert.equal(stepAside(begin(0, 0), -1).place, 0)
  assert.equal(stepAside(begin(PLACES - 1, 0), 1).place, PLACES - 1)
  assert.equal(stepAside({ place: 6, since: 0, aim: 0.2 }, 1).place, 6)
})

test('the score sheet knows a spare after nothing from a strike', () => {
  assert.equal(marksOf([0, 10]), '– /')
  assert.equal(marksOf([8, 2]), '8 /')
  assert.equal(marksOf([10, 10, 3]), 'X X 3')
  assert.equal(marksOf([10, 3, 7]), 'X 3 /')
  assert.equal(marksOf([9, 0]), '9 –')
})

test('it says what the throw did and who won', () => {
  const gutter = { place: 0, aim: -1, power: 1, player: 0, stood: 1023, at: 0 }
  assert.match(outcomeOf(gutter), /^Nothing/)
  const pins = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  ]
  const game = {
    players: pins.map((all, index) => ({ userId: `${index}`, pins: all })),
    turn: 0,
    standing: 1023,
  } as Parameters<typeof resultOf>[0]
  const says = resultOf(game, undefined, (id) => (id === '0' ? 'You' : 'Sam'))
  assert.match(says, /^Sam won, 20 to 10\./)
})
