import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHIFTS, needLevel } from './catalog.ts'
import { GAME_DAY, GAME_HOUR, afterPause, broughtCloser } from './clock.ts'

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
  // Still ahead, such as the end of being dead.
  assert.equal(afterPause(900, 100, 500), 900)
  // Asleep before the pause.
  assert.equal(afterPause(50, 100, 80), 50)
})

test('changing the clock changes no level', () => {
  const now = 50 * GAME_HOUR
  const old = now - 24 * GAME_HOUR // Two real hours: 10 less, before.
  const at = broughtCloser(old, now, 12)
  assert.equal(needLevel('food', { level: 80, at }, now), 70)
  assert.equal(broughtCloser(now + 12 * MINUTE, now, 12), now + MINUTE)
})
