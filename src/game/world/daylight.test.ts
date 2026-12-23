import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_DAY, GAME_HOUR, hourAt } from '../../../convex/lib/clock.ts'
import { daylightAt } from './daylight.ts'

test('the same day starts again after two hours', () => {
  const hour = hourAt(GAME_DAY * 9 + GAME_HOUR * 13.5)
  assert.ok(Math.abs(hour - 13.5) < 1e-6)
})

test('noon is bright and midnight is dark', () => {
  assert.equal(daylightAt(13).dark, 0)
  assert.ok(Math.abs(daylightAt(13).light.strength - 3.6) < 1e-6)
  assert.equal(daylightAt(0).dark, 1)
})

test('the sun rises in the east and sets in the west', () => {
  assert.ok(daylightAt(7).sun.x > 0.9)
  assert.ok(daylightAt(20).sun.x < -0.9)
})

test('nothing jumps from one minute to the next', () => {
  for (let minute = 0; minute < 24 * 60; minute++) {
    const now = daylightAt(minute / 60)
    const next = daylightAt(((minute + 1) / 60) % 24)
    for (const key of ['dark', 'glow', 'awake'] as const)
      assert.ok(Math.abs(now[key] - next[key]) < 0.05, `${key} at ${minute}`)
    const step = Math.abs(now.light.strength - next.light.strength)
    assert.ok(step < 0.15, `light at ${minute}`)
    // The sun hands over to the moon while neither of them shines.
    if (now.light.from.distanceTo(next.light.from) > 0.1)
      assert.ok(now.light.strength + next.light.strength < 0.05)
  }
})

test('the light always comes from above', () => {
  for (let hour = 0; hour < 24; hour += 0.25)
    assert.ok(daylightAt(hour).light.from.y > 0.1)
})

test('clouds take most of the sunlight away', () => {
  const clear = daylightAt(13).light.strength
  assert.ok(daylightAt(13, 1).light.strength < clear / 4)
  assert.ok(daylightAt(13, 1).light.strength > 0)
})
