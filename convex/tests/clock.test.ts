import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHIFTS, needLevel } from '../lib/catalog.ts'
import {
  GAME_DAY,
  GAME_HOUR,
  afterPause,
  broughtCloser,
  homeTime,
} from '../lib/clock.ts'

const MINUTE = 60_000

test('an hour takes five minutes, and a day two hours', () => {
  assert.equal(GAME_HOUR, 5 * MINUTE)
  assert.equal(GAME_DAY, 120 * MINUTE)
})

test('work is over in minutes', () => {
  const minutes = Object.fromEntries(
    SHIFTS.map(({ id, durationMs }) => [id, durationMs / MINUTE]),
  )
  assert.equal(minutes.cafe, 2.5)
  assert.equal(minutes.night, 40)
})

test('a pet gets hungry in game hours', () => {
  assert.equal(needLevel('food', { level: 50, at: 0 }, GAME_HOUR), 45)
})

test('nobody gets hungrier during a pause', () => {
  const need = { level: 50, at: 0 }
  const pausedAt = 2 * GAME_HOUR
  const now = pausedAt + 500 * GAME_HOUR
  const at = afterPause(need.at, pausedAt, now)
  assert.equal(needLevel('food', { ...need, at }, now), 40)
})

test('a pause only counts from when something began', () => {
  assert.equal(afterPause(300, 100, 500), 500)
  assert.equal(afterPause(900, 100, 500), 900)
  assert.equal(afterPause(50, 100, 80), 50)
})

test('changing the clock changes no level', () => {
  const now = 50 * GAME_HOUR
  const old = now - 24 * GAME_HOUR
  const at = broughtCloser(old, now, 12)
  assert.equal(needLevel('food', { level: 80, at }, now), 70)
  assert.equal(broughtCloser(now + 12 * MINUTE, now, 12), now + MINUTE)
})

test('while everybody sleeps a day at home passes in three minutes', () => {
  const clock = { aheadMs: 2 * GAME_DAY, racesSince: 1_000 }
  assert.equal(homeTime(undefined, 500), 500)
  assert.equal(homeTime(clock, 1_000), 1_000 + 2 * GAME_DAY)
  assert.equal(homeTime(clock, 1_000 + 3 * MINUTE), 1_000 + 3 * GAME_DAY)
})

test('the clock at home never jumps when everybody wakes up', () => {
  const clock = { aheadMs: 5, racesSince: 1_000 }
  const now = 1_000 + 7 * MINUTE
  const awake = { aheadMs: homeTime(clock, now) - now }
  assert.equal(homeTime(awake, now), homeTime(clock, now))
  assert.equal(homeTime(awake, now + 1) - homeTime(awake, now), 1)
})
