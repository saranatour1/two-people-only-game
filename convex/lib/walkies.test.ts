import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  HIDEOUTS,
  IDLE_MS,
  SHORTEST_WALK_MS,
  canDig,
  withWayOfCarrying,
  diaryLine,
  endWhenWalkerLeaves,
  hasWalked,
  isIdle,
  isStrolling,
  lostOf,
  onOneBench,
  rollCoax,
  rollHideout,
  rollHold,
  rollKind,
  rollMeet,
  rollPull,
  rollSmell,
  rollStranger,
  roughly,
  walkOf,
  worthOfWalk,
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
  assert.equal(rollKind('cat', {}, always(0.99)), null)
  assert.equal(rollKind('cat', {}, inTurn(0, 0.1)), 'sit')
  assert.equal(rollKind('cat', {}, inTurn(0, 0.6)), 'meet')
  assert.equal(rollKind('dog', {}, inTurn(0, 0.1)), 'smell')
  assert.equal(rollKind('dog', {}, inTurn(0, 0.6)), 'pile')
  assert.equal(rollKind('dog', {}, inTurn(0, 0.9)), 'meet')
  // Hand in hand, less of it.
  assert.equal(rollKind('dog', { hands: true }, always(0.6)), null)
})

test('nothing happens twice in a row', () => {
  for (let luck = 0; luck < 1; luck += 0.05) {
    const random = always(luck)
    for (const last of ['smell', 'meet'] as const)
      for (const species of ['cat', 'dog'])
        assert.notEqual(rollKind(species, { last }, inTurn(0, luck)), last)
    const seen: Array<Ends> = ['shoe', 'friends', 'held']
    assert.notEqual(rollSmell('dog', { seen, canDig: true }, random), 'shoe')
    assert.notEqual(rollMeet({ tight: false, seen }, random), 'friends')
    assert.equal(rollStranger('karlo', random), 'strolch')
    assert.notEqual(rollSmell('dog', { seen, canDig: false }, random), 'dug')
    const cat = rollSmell('cat', { seen: ['along'], canDig: true }, random)
    assert.equal(cat, 'watched')
  }
})

test('a day is only worth so much digging', () => {
  assert.ok(canDig(undefined, 0))
  assert.ok(canDig({ from: 0, money: 5 }, MINUTE))
  assert.ok(!canDig({ from: 0, money: 6 }, MINUTE))
  assert.ok(canDig({ from: 0, money: 6 }, 24 * 60 * MINUTE))
})

test('whoever does not walk goes home after a while', () => {
  assert.ok(hasWalked({}, { x: 0, z: 0 }))
  assert.ok(hasWalked({ last: { x: 0, z: 0 } }, { x: 9, z: 0 }))
  assert.ok(!hasWalked({ last: { x: 0, z: 0 } }, { x: 2, z: 0 }))
  assert.ok(isIdle({ at: 0 }, IDLE_MS + 1))
  assert.ok(!isIdle({ at: 0, movedAt: MINUTE }, IDLE_MS + 1))
})

test('only force and other animals make it run off', () => {
  assert.equal(rollHold(always(0)), 'bolted')
  assert.equal(rollHold(always(0.5)), 'held')
  assert.equal(rollPull(always(0)), 'bolted')
  assert.equal(rollPull(always(0.9)), null)
  assert.equal(rollMeet({ tight: false, seen: [] }, always(0.99)), 'bolted')
  // Held tight, whatever happens.
  for (const luck of [0, 0.3, 0.6, 0.99])
    assert.notEqual(rollMeet({ tight: true, seen: [] }, always(luck)), 'bolted')
})

test('a cat gives in after being asked a few times', () => {
  assert.equal(rollCoax(0, always(0.6)), null)
  assert.equal(rollCoax(1, always(0.6)), 'coaxed')
  assert.equal(rollCoax(3, always(0.99)), 'coaxed')
})

test('a walk is fun by its length, up to a point', () => {
  assert.deepEqual(worthOfWalk(walk, SHORTEST_WALK_MS - 1), { fun: 0, joy: 0 })
  assert.equal(worthOfWalk(walk, 2 * MINUTE).fun, 10)
  const day = worthOfWalk(
    { ...walk, seen: Array<Ends>(20).fill('played') },
    24 * 60 * MINUTE,
  )
  assert.deepEqual(day, { fun: 45, joy: 8 })
  const carried = worthOfWalk({ ...walk, how: 'carrier' }, 5 * MINUTE)
  assert.ok(carried.fun < worthOfWalk(walk, 5 * MINUTE).fun)
  // Out for the last minute, or in for it: only the time counts.
  const out = {
    ...walk,
    ...withWayOfCarrying({ ...walk, how: 'carrier' }, 'lead', 8 * MINUTE),
  }
  assert.equal(worthOfWalk(out, 9 * MINUTE).fun, 21)
  const into = { ...walk, ...withWayOfCarrying(walk, 'carrier', 8 * MINUTE) }
  assert.equal(worthOfWalk(into, 9 * MINUTE).fun, 42)
  const again = { ...into, ...withWayOfCarrying(into, 'lead', 9 * MINUTE) }
  assert.equal(worthOfWalk(again, 9 * MINUTE).fun, 42)
  const dragged = worthOfWalk(
    { ...walk, seen: ['dragged', 'dragged'] },
    2 * MINUTE,
  )
  assert.ok(dragged.joy < 0)
})

test('the diary has one line, about the best part', () => {
  const names = { walker: 'Anna', pet: 'Miso' }
  assert.equal(diaryLine(walk, names, SHORTEST_WALK_MS - 1), null)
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

test('going indoors leaves only what was there to pick up', () => {
  assert.equal(endWhenWalkerLeaves({ kind: 'sit', at: 0 }, 1_000), 'waited')
  assert.equal(endWhenWalkerLeaves({ kind: 'pile', at: 0 }, 1_000), null)
  assert.equal(endWhenWalkerLeaves({ kind: 'pile', at: 0 }, 10_000), 'left')
  assert.equal(endWhenWalkerLeaves({ kind: 'meet', at: 0 }, 10_000), null)
})
