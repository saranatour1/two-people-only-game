import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FULL_LEVEL, MEALS } from './catalog.ts'
import {
  BACK_MS,
  HUNGRY_LEVEL,
  findHabit,
  grabbed,
  isWalking,
  jobsFor,
  nightEnds,
  takenDown,
} from './sleepwalk.ts'
import { isRight } from './trash.ts'

const now = 1_800_000_000_000
const all = { feed: true, dishes: true, trash: true }
const flat = {
  hasPet: true,
  food: { level: 20, at: now },
  away: { tuna: 1 },
  dirty: true,
  trash: { pile: ['banana' as const], since: now },
}
/** Gives these numbers one after the other. */
const rolls = (...numbers: Array<number>) => {
  let next = 0
  return () => numbers[next++ % numbers.length]
}

test('only habits that are bought and switched on get anybody up', () => {
  assert.deepEqual(jobsFor(undefined, flat, now), [])
  assert.deepEqual(jobsFor({ dishes: false }, flat, now), [])
  assert.deepEqual(jobsFor({ trash: true, feed: true }, flat, now), [
    'feed',
    'trash',
  ])
})

test('nobody gets up for a job that is done, or that their partner is at', () => {
  assert.deepEqual(jobsFor(all, { ...flat, dirty: false }, now, ['trash']), [
    'feed',
  ])
  const nothing = { ...flat, dirty: false, trash: { pile: [], since: now } }
  assert.deepEqual(jobsFor(all, { ...nothing, away: { tuna: 0 } }, now), [])
  assert.deepEqual(jobsFor(all, { ...nothing, hasPet: false }, now), [])
  const fed = { ...nothing, food: { level: HUNGRY_LEVEL + 1, at: now } }
  assert.deepEqual(jobsFor(all, fed, now), [])
})

test('a meal at night leaves room for one from somebody who is awake', () => {
  assert.ok(HUNGRY_LEVEL + MEALS.loved < FULL_LEVEL)
})

test('a night takes as long as its jobs and the way back', () => {
  const night = { at: now, jobs: ['dishes' as const] }
  const ends = now + findHabit('dishes').ms + BACK_MS
  assert.equal(nightEnds(night), ends)
  assert.ok(isWalking(night, now) && !isWalking(night, ends))
  assert.ok(!isWalking(undefined, now))
})

test('a sleeping hand finds the food it eats, unless it slips', () => {
  const away = { kibble: 1, tuna: 2, pate: 0 }
  assert.equal(grabbed(away, ['tuna'], rolls(0.9, 0)), 'tuna')
  assert.equal(grabbed(away, ['tuna'], rolls(0, 0)), 'kibble')
  // It cannot take what is not there.
  assert.equal(grabbed(away, ['pate'], rolls(0.9, 0.99)), 'tuna')
  assert.equal(grabbed({ tuna: 0 }, ['tuna'], rolls(0.9)), null)
})

test('the trash is gone in the morning, and one piece may be in the wrong bin', () => {
  const trash = {
    pile: ['banana' as const, 'jar' as const],
    since: now,
    row: 4,
  }
  const good = takenDown(trash, now, rolls(0.9))
  assert.deepEqual([good.slipped, good.trash.pile], [false, []])
  // Not a way to earn what Herr Brammer pays for a whole row.
  assert.equal(good.trash.row, 4)
  for (const roll of [0, 0.4, 0.99]) {
    const bad = takenDown(trash, now, rolls(0, roll, roll))
    assert.ok(bad.slipped && bad.trash.checkAt! > now)
    const [wrong] = bad.trash.wrong!
    assert.ok(!isRight(wrong.piece, wrong.bin))
    assert.deepEqual(bad.trash.pile, [])
  }
})
