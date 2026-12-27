import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Id } from '../_generated/dataModel'
import {
  COUNTDOWN_MS,
  LAST_ONE_HAS_MS,
  LONGEST_RACE_MS,
  NOTHING,
  colourOf,
  conclude,
  diaryLine,
  finish,
  giveUp,
  isAtWheel,
  isRacer,
  isRunning,
  isWaiting,
  ready,
  resultOf,
  without,
} from '../lib/racing.ts'

const [mia, tom] = ['mia', 'tom'] as Array<Id<'users'>>
const NOW = 1_800_000_000_000
const both = () => true
const nobody = () => false
const name = (id: string) => (id === mia ? 'Mia' : 'Tom')
const started = ready(ready(NOTHING, mia, tom, NOW), tom, mia, NOW)
const AFTER = NOW + COUNTDOWN_MS
const at = (seconds: number) => AFTER + seconds * 1000

test('a race for two starts once both are ready', () => {
  const first = ready(NOTHING, mia, tom, NOW)
  assert.equal(first.startsAt, undefined)
  assert.ok(isWaiting(first, mia))
  assert.ok(!isWaiting(first, tom))
  assert.equal(started.startsAt, AFTER)
  assert.deepEqual(Object.keys(started.rounds).sort(), [mia, tom])
})

test('against the clock nobody has to wait', () => {
  const alone = ready(NOTHING, mia, null, NOW)
  assert.equal(alone.startsAt, AFTER)
  assert.deepEqual(Object.keys(alone.rounds), [mia])
})

test('the faster one wins, whoever the server hears from first', () => {
  const first = finish(started, tom, 62_000, at(62))!
  assert.equal(conclude(first, both, at(62)).endedAt, undefined)
  const second = finish(first, mia, 61_500, at(62.3))!
  const ended = conclude(second, both, at(62.3))
  assert.equal(resultOf(ended).winner, mia)
  assert.deepEqual(ended.scores[mia], { wins: 1, bestMs: 61_500 })
  assert.deepEqual(ended.scores[tom], { wins: 0, bestMs: 62_000 })
  assert.equal(
    diaryLine(second, ended, name)?.text,
    'Mia won the car race in 61.5\u00a0s. Tom needed 62.0\u00a0s.',
  )
  assert.equal(diaryLine(ended, ended, name), null)
})

test('a dead heat has no winner', () => {
  const first = finish(started, tom, 62_000, at(62))!
  const ended = conclude(finish(first, mia, 62_000, at(62))!, both, at(62))
  assert.ok(ended.endedAt)
  assert.equal(resultOf(ended).winner, null)
  assert.equal(diaryLine(first, ended, name), null)
})

test('whoever gets out or closes the game loses', () => {
  const out = giveUp(started, tom)
  assert.equal(conclude(out, both, at(9)).endedAt, undefined)
  const ended = conclude(finish(out, mia, 70_000, at(70))!, both, at(70))
  assert.equal(resultOf(ended).winner, mia)
  assert.equal(
    diaryLine(out, ended, name)?.text,
    'Mia won the car race. Tom gave up.',
  )
  const closed = finish(started, mia, 70_000, at(70))!
  const gone = conclude(closed, (id) => id === mia, at(70))
  assert.equal(resultOf(gone).winner, mia)
})

test('if both give up, nobody wins', () => {
  const ended = conclude(started, nobody, at(20))
  assert.ok(ended.endedAt)
  assert.deepEqual(ended.scores, {})
})

test('getting out after the finish takes nothing away', () => {
  const first = finish(started, tom, 62_000, at(62))!
  assert.equal(giveUp(first, tom), first)
})

test('getting out while waiting takes the invitation back', () => {
  const waits = ready(NOTHING, mia, tom, NOW)
  assert.deepEqual(giveUp(waits, mia).rounds, {})
})

test('times that cannot be true do not count', () => {
  assert.equal(finish(started, mia, 20_000, at(20)), null)
  assert.equal(finish(started, mia, 90_000, at(60)), null)
  assert.equal(finish(started, mia, 40_000, at(90)), null)
  assert.equal(finish(started, mia, NaN, at(60)), null)
  assert.equal(
    finish(ready(NOTHING, tom, null, NOW), mia, 60_000, at(60)),
    null,
  )
  const once = finish(started, mia, 60_000, at(60))!
  assert.equal(finish(once, mia, 59_000, at(60)), null)
})

test('a record only gets better', () => {
  const first = conclude(finish(started, mia, 60_000, at(60))!, nobody, at(60))
  const later = at(100)
  const again = ready(first, mia, null, later)
  assert.equal(again.scores[mia].bestMs, 60_000)
  const slower = finish(again, mia, 70_000, later + COUNTDOWN_MS + 70_000)!
  assert.equal(slower.scores[mia].bestMs, 60_000)
  assert.equal(slower.scores[mia].wins, 1)
})

test('a race that nobody ends is over by itself', () => {
  const late = AFTER + LONGEST_RACE_MS
  assert.ok(isRunning(started, late - 1))
  assert.ok(!isRunning(started, late))
  assert.ok(conclude(started, both, late).endedAt)
})

test('only somebody in a race car is at the wheel, and only online they race', () => {
  const spot = { place: 'town', gesture: { id: 'race-red' } }
  assert.ok(isAtWheel({ spot }))
  assert.ok(!isAtWheel({ spot: { place: 'town' } }))
  assert.ok(isRacer({ online: true, spot }))
  assert.ok(!isRacer({ online: false, spot }))
  assert.ok(!isRacer({ online: true, spot: { place: 'town' } }))
  assert.equal(colourOf('race-blue'), 'blue')
  assert.equal(colourOf('drive'), null)
  assert.equal(colourOf('constructor'), null)
})

test('who moves out leaves nothing behind', () => {
  const ended = conclude(finish(started, mia, 60_000, at(60))!, nobody, at(60))
  const { rounds, scores } = without(ended, mia)
  assert.deepEqual([Object.keys(rounds), Object.keys(scores)], [[tom], []])
})

test('once one is in, the race ends though the other never gets there', () => {
  const first = finish(started, mia, 62_000, at(62))!
  const late = AFTER + 62_000 + LAST_ONE_HAS_MS
  assert.equal(conclude(first, both, late - 1).endedAt, undefined)
  const ended = conclude(first, both, late)
  assert.equal(ended.endedAt, late)
  assert.equal(resultOf(ended).winner, mia)
  const again = ready(ended, mia, null, late)
  assert.equal(again.startsAt, late + COUNTDOWN_MS)
})
