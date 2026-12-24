import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  OFFENCE_COOLDOWNS,
  EXCUSES,
  FORGOTTEN_AFTER_MS,
  JAIL_MS,
  MAX_ANNOYED_FINE,
  MAX_BAIL,
  MAX_FINE,
  MAX_TUNES,
  MIN_FINE,
  NOTES,
  TUNE_SHORTENS_JAIL_MS,
  VISIT_FROM_POINTS,
  bailFor,
  coolingDown,
  dearer,
  excuseChance,
  fineFor,
  heatOf,
  isQuietTime,
  nextTune,
  offenceRule,
  offeredExcuses,
  tuneFor,
} from './police.ts'

const NOW = Date.UTC(2026, 11, 23, 9)

test('nothing stored means innocent', () => {
  assert.equal(heatOf(undefined, NOW), 0)
  assert.equal(heatOf([], NOW), 0)
})

test('offences add up, and old ones are forgotten', () => {
  const offences = [
    { kind: 'shoplifting', at: NOW - FORGOTTEN_AFTER_MS },
    { kind: 'graffiti', at: NOW - 5_000 },
    { kind: 'cone-theft', at: NOW },
  ]
  assert.equal(heatOf(offences, NOW), 3)
})

test('offences of other features count, whatever they are called', () => {
  for (const kind of ['kept-a-wallet', 'constructor', '__proto__', '']) {
    assert.ok(offenceRule(kind).weight > 0)
    assert.equal(typeof offenceRule(kind).text, 'string')
  }
  const twice = [
    { kind: 'kept-a-wallet', at: NOW },
    { kind: 'kept-a-wallet', at: NOW },
  ]
  assert.ok(heatOf(twice, NOW) >= VISIT_FROM_POINTS)
})

test('fines and bail stay within their limits', () => {
  assert.equal(fineFor(0), MIN_FINE)
  assert.equal(fineFor(1_000), MAX_FINE)
  assert.equal(dearer(dearer(dearer(MAX_FINE))), MAX_ANNOYED_FINE)
  assert.equal(bailFor(0), 0)
  assert.equal(bailFor(-5), 0)
  assert.equal(bailFor(1), bailFor(60_000))
  assert.ok(bailFor(61_000) > bailFor(60_000))
  assert.equal(bailFor(99 * 60 * 60_000), MAX_BAIL)
})

test('the same crime has to wait, and others do not', () => {
  assert.equal(coolingDown(undefined, 'steal', NOW), false)
  const done = { steal: NOW - OFFENCE_COOLDOWNS.steal + 1 }
  assert.equal(coolingDown(done, 'steal', NOW), true)
  assert.equal(coolingDown(done, 'steal', NOW + 1), false)
  assert.equal(coolingDown(done, 'paint', NOW), false)
})

test('quiet time follows the clock in Germany, summer and winter', () => {
  const at = (month: number, hour: number) => Date.UTC(2026, month, 10, hour)
  // January: one hour ahead of UTC.
  assert.equal(isQuietTime(at(0, 12)), true)
  assert.equal(isQuietTime(at(0, 14)), false)
  assert.equal(isQuietTime(at(0, 21)), true)
  assert.equal(isQuietTime(at(0, 5)), false)
  // July: two hours.
  assert.equal(isQuietTime(at(6, 11)), true)
  assert.equal(isQuietTime(at(6, 13)), false)
  assert.equal(isQuietTime(at(6, 20)), true)
  assert.equal(isQuietTime(at(6, 4)), false)
})

test('an excuse that fits works more often, and an unknown one never', () => {
  assert.ok(excuseChance('art', ['graffiti']) > excuseChance('art', ['noise']))
  assert.equal(excuseChance('nonsense', ['graffiti']), 0)
})

test('three different excuses, with one that fits if there is any', () => {
  for (let run = 0; run < 50; run++) {
    const offered = offeredExcuses(['graffiti'], Math.random)
    assert.equal(new Set(offered).size, 3)
    assert.ok(offered.includes('art'))
    assert.equal(offeredExcuses(['kept-a-wallet'], Math.random).length, 3)
  }
  assert.ok(EXCUSES.length >= 3)
})

test('a tune is the same on both sides, longer each round, and playable', () => {
  assert.deepEqual(tuneFor(NOW, 2), tuneFor(NOW, 2))
  assert.equal(tuneFor(NOW, 3).length, tuneFor(NOW, 2).length + 1)
  for (const note of tuneFor(NOW, 40)) assert.ok(note >= 0 && note < NOTES)
})

test('a new sentence starts the tunes over', () => {
  const cell = { until: NOW, tunes: 3, notes: [1], at: NOW - 1_000 }
  assert.equal(nextTune(undefined, NOW).round, 0)
  assert.equal(nextTune(cell, NOW).round, 3)
  assert.equal(nextTune(cell, NOW + 60_000).round, 0)
})

test('a night is five minutes, and neither bail nor tunes make it a joke', () => {
  assert.equal(JAIL_MS, 5 * 60_000)
  assert.equal(bailFor(JAIL_MS), 30)
  assert.ok(MAX_TUNES * TUNE_SHORTENS_JAIL_MS <= JAIL_MS / 4)
})

test('being caught is worse than getting away, and nights worse than days', () => {
  const weight = (kind: string) => offenceRule(kind).weight
  assert.ok(weight('caught-shoplifting') >= VISIT_FROM_POINTS)
  assert.ok(weight('caught-shoplifting') > weight('shoplifting'))
  assert.ok(weight('noise-at-night') > weight('noise'))
})

test('nobody lives off shoplifting', () => {
  assert.ok(OFFENCE_COOLDOWNS.steal >= 10 * 60_000)
})
