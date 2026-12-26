import assert from 'node:assert/strict'
import { test } from 'node:test'

import { EGGS } from '../lib/eggs.ts'
import {
  MILESTONES,
  mergeMilestones,
  mergeStuck,
  milestonesOn,
  reachedBy,
  reachedSoFar,
  withSticker,
} from '../lib/milestones.ts'
import type { Flat, Line } from '../lib/milestones.ts'

const NEW: Flat = {
  residents: ['anna'],
  wallet: 60,
  wasted: 0,
  learned: [],
  tastes: { lovedFood: 'tuna' },
}
const after = (before: Flat, change: Partial<Flat>) =>
  reachedBy(before, { ...before, ...change }, Object.keys(change), 1_000)
const ids = (change: Partial<Flat>, line: Line = { kind: 'home' }) =>
  [
    ...after(NEW, change),
    ...milestonesOn(line).filter(
      ({ isReached }) =>
        isReached?.({ ...NEW, ...change }, line, 1_000) ?? true,
    ),
  ].map(({ id }) => id)

test('a new flat has reached nothing', () => {
  assert.deepEqual(ids({}), [])
})

test('ids are different, and every milestone pays something', () => {
  assert.equal(new Set(MILESTONES.map(({ id }) => id)).size, MILESTONES.length)
  assert.ok(MILESTONES.every(({ reward }) => reward > 0))
})

test('only a change can reach one', () => {
  const both = { residents: ['anna', 'ben'] }
  assert.deepEqual(ids(both), ['two'])
  assert.deepEqual(after({ ...NEW, ...both }, both), [])
  assert.deepEqual(after({ ...NEW, ...both }, { wallet: 5 }), [])
})

test('one that was missed can still be found later', () => {
  const both = { ...NEW, residents: ['anna', 'ben'], wallet: 1_000 }
  assert.deepEqual(
    reachedSoFar(both, 1_000).map(({ id }) => id),
    ['two', 'thousand'],
  )
  assert.deepEqual(reachedSoFar(NEW, 1_000), [])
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

test('newer things count as well', () => {
  assert.deepEqual(ids({}, { kind: 'dinner' }), ['dinner'])
  assert.deepEqual(ids({ visits: { guests: [{}] } }), ['guests'])
  assert.deepEqual(ids({ care: { chasedAt: 1 } }), ['thread'])
  assert.deepEqual(ids({ fishing: { tasks: ['first'] } }), ['fish'])
  assert.deepEqual(ids({ fishing: { tasks: ['first', 'heinz'] } }), [
    'fish',
    'heinz',
  ])
  assert.deepEqual(ids({}, { kind: 'heidepark' }), ['coaster'])
})

test('evenings on the sofa: one lap, both laps, and always the same', () => {
  const evening = (wins: Record<string, number>, streak: number) =>
    ids({ favourite: { wins, streak } })
  assert.deepEqual(evening({}, 0), [])
  assert.deepEqual(evening({ anna: 1 }, 1), ['picked'])
  assert.deepEqual(evening({ anna: 1, ben: 1 }, 1), ['picked', 'fair'])
  assert.deepEqual(evening({ anna: 3 }, 3), ['picked', 'streak'])
})

test('a friend is not yet a best friend', () => {
  const liked = (likes: number) =>
    ids({ people: { known: { anna: { baker: { likes } } } } })
  assert.deepEqual(liked(3), [])
  assert.deepEqual(liked(4), ['friend'])
  assert.deepEqual(liked(10), ['friend', 'best'])
})

test('a bottle from somebody in town counts once it is returned', () => {
  const people = { empties: { baker: 1 } }
  assert.deepEqual(ids({ people }), [])
  assert.deepEqual(ids({}, { kind: 'pfand' }), ['pfand'])
  assert.deepEqual(ids({ people }, { kind: 'pfand' }), ['pfand', 'empties'])
})

test('two who move in together have both of their milestones', () => {
  assert.deepEqual(mergeMilestones({ box: 5, two: 9 }, { two: 3 }), {
    box: 5,
    two: 3,
  })
})

test('a sticker goes in once, and only when it is unlocked', () => {
  const reached = { box: 5, two: 9 }
  assert.deepEqual(withSticker({ reached }, 'box'), ['box'])
  assert.deepEqual(withSticker({ reached, stuck: ['box'] }, 'two'), [
    'box',
    'two',
  ])
  assert.equal(withSticker({ reached, stuck: ['box'] }, 'box'), null)
  assert.equal(withSticker({ reached }, 'jail'), null)
  assert.equal(withSticker({}, 'box'), null)
})

test('two who move in together have both of their stickers', () => {
  assert.deepEqual(mergeStuck(['box', 'two'], ['two', 'fish']), [
    'box',
    'two',
    'fish',
  ])
  assert.deepEqual(mergeStuck(), [])
})
