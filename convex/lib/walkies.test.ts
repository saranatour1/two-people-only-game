import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  HIDEOUTS,
  SHORTEST_MS,
  diaryLine,
  isStrolling,
  lostOf,
  onOneBench,
  rollCoax,
  rollHideout,
  rollHold,
  rollKind,
  rollMeet,
  rollPull,
  roughly,
  walkOf,
  worth,
} from './walkies.ts'
import type { Ends, Lost, Walk } from './walkies.ts'

const MINUTE = 60_000
const by = 'anna' as Walk['by']
const walk: Walk = { id: 'w', by, at: 0, how: 'lead', seen: [] }
const always = (value: number) => () => value
/** One value after the other. */
const inTurn =
  (...values: Array<number>) =>
  () =>
    values.shift() ?? 0

test('a walk counts only while the pet is out with that player', () => {
  assert.equal(walkOf({ at: 'out', userId: by }, { walk }), walk)
  assert.equal(walkOf({ at: 'out', userId: 'ben' }, { walk }), null)
  assert.equal(walkOf({ at: 'flat' }, { walk }), null)
  assert.equal(walkOf(undefined, { walk }), null)
  assert.equal(walkOf({ at: 'out', userId: by }, undefined), null)
})

test('a pet is lost only while nobody else has it', () => {
  const lost = { id: 'l' } as Lost
  assert.equal(lostOf({ at: 'lost' }, { lost }), lost)
  assert.equal(lostOf({ at: 'flat' }, { lost }), null)
  assert.equal(lostOf({ at: 'lost' }, {}), null)
})

test('cats sit and dogs do not, and sometimes nothing happens', () => {
  assert.equal(rollKind('cat', always(0.99)), null)
  assert.equal(rollKind('cat', inTurn(0, 0.1)), 'sit')
  assert.equal(rollKind('cat', inTurn(0, 0.9)), 'meet')
  assert.equal(rollKind('dog', inTurn(0, 0.1)), 'smell')
  assert.equal(rollKind('dog', inTurn(0, 0.6)), 'pile')
  assert.equal(rollKind('dog', inTurn(0, 0.9)), 'meet')
})

test('only force and other animals make it run off', () => {
  assert.equal(rollHold(always(0)), 'bolted')
  assert.equal(rollHold(always(0.5)), 'held')
  assert.equal(rollPull(always(0)), 'bolted')
  assert.equal(rollPull(always(0.9)), null)
  assert.equal(rollMeet(false, always(0.99)), 'bolted')
  // Held tight, whatever happens.
  for (const luck of [0, 0.3, 0.6, 0.99])
    assert.notEqual(rollMeet(true, always(luck)), 'bolted')
})

test('a cat gives in after being asked a few times', () => {
  assert.equal(rollCoax(0, always(0.6)), null)
  assert.equal(rollCoax(1, always(0.6)), 'coaxed')
  assert.equal(rollCoax(3, always(0.99)), 'coaxed')
})

test('a walk is fun by its length, up to a point', () => {
  assert.deepEqual(worth(walk, SHORTEST_MS - 1), { fun: 0, joy: 0 })
  assert.equal(worth(walk, 2 * MINUTE).fun, 10)
  const day = worth(
    { ...walk, seen: Array<Ends>(20).fill('played') },
    24 * 60 * MINUTE,
  )
  assert.deepEqual(day, { fun: 45, joy: 8 })
  const carried = worth({ ...walk, how: 'carrier' }, 5 * MINUTE)
  assert.ok(carried.fun < worth(walk, 5 * MINUTE).fun)
  const dragged = worth({ ...walk, seen: ['dragged', 'dragged'] }, 2 * MINUTE)
  assert.ok(dragged.joy < 0)
})

test('the diary has one line, about the best part', () => {
  const names = { walker: 'Anna', pet: 'Miso' }
  assert.equal(diaryLine(walk, names, SHORTEST_MS - 1), null)
  assert.equal(diaryLine(walk, names, MINUTE), 'Anna walked Miso for 1 minute.')
  assert.equal(
    diaryLine({ ...walk, seen: ['along', 'played'] }, names, 4 * MINUTE),
    'Anna walked Miso for 4 minutes. Miso made a friend and played.',
  )
})

test('it hides out of sight, and somewhere else the second time', () => {
  const places = [...HIDEOUTS, { x: 0, z: 0 }, { x: -325, z: 227 }]
  for (const from of places)
    for (let luck = 0; luck < 1; luck += 0.05) {
      const first = rollHideout(from, null, always(luck))
      const { x, z } = HIDEOUTS[first]
      assert.ok(Math.hypot(x - from.x, z - from.z) > 28)
      assert.notEqual(rollHideout(from, first, always(luck)), first)
    }
})

test('the map is wrong, but not by much', () => {
  for (let luck = 0; luck < 1; luck += 0.1) {
    const { x, z } = roughly({ x: 5, z: 5 }, always(luck))
    const off = Math.hypot(x - 5, z - 5)
    assert.ok(off > 9.9 && off < 20.1)
  }
})

test('a bench is for two who sit on it', () => {
  const sits = { place: 'town', x: 0, z: 0, gesture: { id: 'sit' } }
  assert.ok(onOneBench(sits, { ...sits, x: 0.56 }))
  assert.ok(!onOneBench(sits, { ...sits, x: 3 }))
  assert.ok(!onOneBench(sits, { place: 'town', x: 0.56, z: 0 }))
  assert.ok(!onOneBench({ ...sits, place: 'flat' }, { ...sits, x: 0.56 }))
  assert.ok(!isStrolling(sits))
  assert.ok(isStrolling({ place: 'town', x: 0, z: 0 }))
  assert.ok(!isStrolling(undefined))
})
