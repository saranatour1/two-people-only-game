import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_HOUR } from '../../../convex/lib/clock.ts'
import { weatherAt } from './weather.ts'

const DECEMBER = Date.UTC(2026, 11, 23)
const JULY = Date.UTC(2026, 6, 23)
const month = (from: number) =>
  Array.from({ length: 2000 }, (_, index) =>
    weatherAt(from + index * GAME_HOUR),
  )

test('it snows in winter and rains in summer', () => {
  for (const { rain, wet, lying, bare } of month(DECEMBER)) {
    assert.equal(rain + wet, 0)
    assert.ok(lying >= 0.78 && lying <= 1)
    assert.ok(bare)
  }
  for (const { snow, lying, bare } of month(JULY)) {
    assert.equal(snow + lying, 0)
    assert.ok(!bare)
  }
})

test('there is some of every weather', () => {
  const days = month(DECEMBER)
  const share = (is: (day: (typeof days)[number]) => boolean) =>
    days.filter(is).length / days.length
  assert.ok(share(({ clouds }) => clouds < 0.1) > 0.15)
  assert.ok(share(({ clouds }) => clouds > 0.9) > 0.15)
  assert.ok(share(({ snow }) => snow > 0.1) > 0.1)
  assert.ok(share(({ snow }) => snow > 0.1) < 0.45)
})

test('nothing falls out of a clear sky, and nothing changes at once', () => {
  let last = weatherAt(JULY)
  for (let at = JULY; at < JULY + 200 * GAME_HOUR; at += 5_000) {
    const now = weatherAt(at)
    assert.ok(now.rain === 0 || now.clouds > 0.8)
    assert.ok(Math.abs(now.clouds - last.clouds) < 0.1)
    assert.ok(Math.abs(now.rain - last.rain) < 0.2)
    last = now
  }
})
