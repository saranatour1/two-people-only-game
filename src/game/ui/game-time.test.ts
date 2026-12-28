import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_DAY, GAME_HOUR, GAME_MINUTE } from '../../../convex/lib/clock.ts'
import { isSunday } from '../../../convex/lib/hours.ts'
import {
  formatGameDay,
  formatGameLength,
  formatGameTime,
} from '../../lib/format.ts'

test('the clock on the screen says the hour that the sun goes by', () => {
  const midnight = 9_000 * GAME_DAY
  assert.equal(formatGameTime(midnight), '00:00')
  assert.equal(formatGameTime(midnight + 6 * GAME_HOUR), '06:00')
  assert.equal(
    formatGameTime(midnight + 18 * GAME_HOUR + 5 * GAME_MINUTE),
    '18:05',
  )
  assert.equal(formatGameTime(midnight + GAME_DAY - 1), '23:59')
})

test('the screen says Sunday when the shops do', () => {
  for (let day = 9_000; day < 9_007; day++)
    assert.equal(
      formatGameDay(day * GAME_DAY) === 'Sun',
      isSunday(day * GAME_DAY),
    )
})

test('a sleep is told in its largest unit', () => {
  assert.equal(formatGameLength(3.9 * GAME_DAY), '3 days')
  assert.equal(formatGameLength(GAME_DAY), '1 day')
  assert.equal(formatGameLength(5 * GAME_HOUR), '5 hours')
  assert.equal(formatGameLength(0), '0 minutes')
})
