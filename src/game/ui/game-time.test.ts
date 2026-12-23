import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_DAY, GAME_HOUR, GAME_MINUTE } from '../../../convex/lib/clock.ts'
import { formatGameTime } from '../../lib/format.ts'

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
