import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EGGS } from './people.ts'
import { MILESTONES, newlyReached, together } from './milestones.ts'
import type { Flat } from './milestones.ts'

const NEW: Flat = {
  residents: ['anna'],
  wallet: 60,
  wasted: 0,
  learned: [],
  tastes: { lovedFood: 'tuna' },
}
const ids = (flat: Partial<Flat>, line = { kind: 'home' }, already = {}) =>
  newlyReached({ ...NEW, ...flat }, already, line, 1_000).map(({ id }) => id)

test('a new flat has reached nothing', () => {
  assert.deepEqual(ids({}), [])
})

test('ids are different, and every milestone pays something', () => {
  assert.equal(new Set(MILESTONES.map(({ id }) => id)).size, MILESTONES.length)
  assert.ok(MILESTONES.every(({ reward }) => reward > 0))
})

test('each counts once', () => {
  assert.deepEqual(ids({ residents: ['anna', 'ben'] }), ['two'])
  assert.deepEqual(
    ids({ residents: ['anna', 'ben'] }, { kind: 'home' }, { two: 1 }),
    [],
  )
})

test('some are about what just happened', () => {
  const paid = (money: number) => ({ kind: 'shift', money })
  assert.deepEqual(ids({}, paid(10)), ['wages'])
  assert.deepEqual(ids({}, { kind: 'shift' }), [])
  assert.deepEqual(ids({}, { kind: 'death' }), ['dead'])
})

test('some are about what you have', () => {
  assert.deepEqual(ids({ wasted: 520 }), ['wasted', 'ruined'])
  assert.deepEqual(ids({ people: { eggs: EGGS.map(({ id }) => id) } }), [
    'eggs',
  ])
  assert.deepEqual(ids({ family: { married: { why: 'love', at: 0 } } }), [
    'engaged',
    'married',
  ])
})

test('two who move in together have both of their milestones', () => {
  assert.deepEqual(together({ box: 5, two: 9 }, { two: 3 }), { box: 5, two: 3 })
})
