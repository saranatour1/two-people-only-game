import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_HOUR } from '../lib/clock.ts'
import { seasonAt, skyAt, weatherAt } from '../lib/weather.ts'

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

test('the seasons follow the real calendar, and only winter is cold', () => {
  const seasons = Array.from({ length: 12 }, (_, month) =>
    seasonAt(Date.UTC(2027, month, 15)),
  )
  assert.deepEqual(seasons, [
    ...['winter', 'winter', 'spring', 'spring', 'spring', 'summer'],
    ...['summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'],
  ])
  seasons.forEach((season, month) =>
    assert.equal(
      weatherAt(Date.UTC(2027, month, 15)).cold,
      season === 'winter',
    ),
  )
})

test('every sky of a season comes by within a day', () => {
  const skies = (from: number) =>
    [
      ...new Set(
        Array.from({ length: 24 * 12 }, (_, index) =>
          skyAt(from + index * GAME_HOUR),
        ),
      ),
    ].sort()
  assert.deepEqual(skies(DECEMBER), ['clear', 'clouds', 'snow'])
  assert.deepEqual(skies(JULY), ['clear', 'clouds', 'rain'])
})
