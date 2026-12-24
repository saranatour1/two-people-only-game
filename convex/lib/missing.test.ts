import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CLUES_TO_FIND_IT,
  NOT_SEEN,
  PET_WITNESSES,
  afterAsking,
  areaAfter,
  isAreaKnown,
  witnessLine,
  maySlipOut,
  newTrail,
  wayTo,
} from './missing.ts'
import { FOLK } from './people.ts'
import { HIDEOUTS } from './walkies.ts'

const EVERYBODY = Object.keys(PET_WITNESSES)
const HOUR = 60 * 60_000
const now = 100 * HOUR
type Home = Parameters<typeof maySlipOut>[0]
const evening = {
  petName: 'Miso',
  favourite: { last: {}, met: 1 },
} as unknown as Home

test('it slips out once in a while, and never on the first evening', () => {
  assert.ok(maySlipOut(evening, now))
  assert.ok(!maySlipOut({ petName: 'Miso' }, now))
  assert.ok(
    !maySlipOut({ ...evening, walkies: { slippedAt: now - HOUR } }, now),
  )
  assert.ok(
    maySlipOut({ ...evening, walkies: { slippedAt: now - 3 * HOUR } }, now),
  )
})

test('it stays when somebody has it, or something better is going on', () => {
  for (const change of [
    { petAt: { at: 'lost' } },
    { petAt: { at: 'grandma' } },
    { petAt: { at: 'lap', userId: 'anna' } },
    { favourite: { last: {}, met: 3 } },
    { care: { held: { x: 0, z: 0, turn: 0, until: now + 1 } } },
    { lastReaction: { kind: 'ate', itemId: 'kibble', at: now - 1_000 } },
  ])
    assert.ok(
      !maySlipOut({ ...evening, ...change } as Home, now),
      JSON.stringify(change),
    )
})

test('everybody in town has an answer', () => {
  assert.deepEqual(Object.keys(NOT_SEEN).sort(), Object.keys(FOLK).sort())
  for (const id of EVERYBODY) assert.ok(Object.hasOwn(FOLK, id), id)
})

test('whoever you ask first, following the trail leads to it', () => {
  for (const first of Object.keys(NOT_SEEN))
    for (let luck = 0; luck < 1; luck += 0.07) {
      let trail = newTrail(EVERYBODY, () => luck)
      assert.equal(new Set(trail.saw).size, CLUES_TO_FIND_IT)
      trail = afterAsking(trail, first, EVERYBODY)
      for (let asked = 0; trail.next; asked++) {
        assert.ok(asked < CLUES_TO_FIND_IT)
        trail = afterAsking(trail, trail.next, EVERYBODY)
      }
      assert.equal(trail.told.length, CLUES_TO_FIND_IT)
    }
})

test('nobody tells you twice, or sends you to somebody who hates you', () => {
  const trail = { saw: ['baker', 'barista', 'gardener'], told: [] }
  const once = afterAsking(trail, 'baker', ['baker', 'gardener'])
  assert.deepEqual(once, { ...trail, told: ['baker'], next: 'gardener' })
  assert.deepEqual(afterAsking(once, 'baker', ['baker', 'gardener']), once)
  assert.equal(afterAsking(once, 'cyclist', []).next, undefined)
})

test('the search begins with somebody who talks to you', () => {
  const angry = ['caretaker', 'baker', 'grandma']
  const willing = EVERYBODY.filter((id) => !angry.includes(id))
  for (let luck = 0; luck < 1; luck += 0.07) {
    const { saw, next } = newTrail(willing, () => luck)
    for (const id of [...saw, next!]) assert.ok(willing.includes(id), id)
  }
  assert.equal(newTrail(EVERYBODY, () => 0.5).next, 'caretaker')
  // Everybody hates you. Somebody saw it all the same.
  assert.equal(newTrail([], () => 0.5).saw.length, CLUES_TO_FIND_IT)
})

test('every clue makes the area smaller', () => {
  const off = (clues: number, luck: number) => {
    const { x, z } = areaAfter(clues, 3, () => luck)
    return Math.hypot(x - HIDEOUTS[3].x, z - HIDEOUTS[3].z)
  }
  assert.ok(off(1, 0) > off(2, 0.99))
  assert.ok(off(2, 0) >= off(3, 0.99))
})

test('it is on the map once somebody has seen it, or it has run from you', () => {
  const trail = { saw: ['baker'], told: [] }
  assert.ok(isAreaKnown({ bolts: 0 }))
  assert.ok(!isAreaKnown({ bolts: 0, trail }))
  assert.ok(isAreaKnown({ bolts: 1, trail }))
  assert.ok(isAreaKnown({ bolts: 0, trail: { ...trail, told: ['baker'] } }))
})

test('they point the right way, and to the right person', () => {
  assert.equal(wayTo({ x: 24, z: 0 }), 'north')
  assert.equal(wayTo({ x: 24, z: 200 }), 'south')
  assert.equal(wayTo({ x: -100, z: 57 }), 'west')
  assert.equal(wayTo({ x: 90, z: -8 }), 'north-east')
  const trail = { saw: ['baker'], told: [], next: 'baker' }
  assert.match(witnessLine('cyclist', trail, 0), /blur.*Ask Uwe/)
  const told = { saw: ['baker'], told: ['baker'] }
  assert.match(witnessLine('baker', told, 0), /rolls.*north-west\.$/)
})
