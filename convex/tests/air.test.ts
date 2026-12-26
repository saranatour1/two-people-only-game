import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BREATH_SHOWS_BELOW,
  DIAL,
  MAX_BILL,
  OUTSIDE_DEGREES,
  GLASS_STEAMS_UP_BELOW,
  airAt,
  airedLine,
  heated,
  heatingLine,
  windowTurned,
} from '../lib/air.ts'
import type { Air } from '../lib/air.ts'

const now = 1_800_000_000_000
const MINUTE = 60_000
const later = (minutes: number) => now + minutes * MINUTE
const stuffy = heated({}, 3, now - 60 * MINUTE)

test('a new flat is as warm as its thermostat says', () => {
  assert.equal(airAt({}, now).degrees, DIAL[3].degrees)
})

test('the room follows the thermostat, and never goes past it', () => {
  for (const [dial, { degrees }] of DIAL.entries()) {
    const air = heated({}, dial, now)
    const soon = airAt(air, later(1)).degrees
    const late = airAt(air, later(60)).degrees
    assert.ok(Math.abs(late - degrees) < 0.1)
    assert.ok(Math.abs(soon - degrees) <= Math.abs(20 - degrees))
  }
})

test('turning it twice at once changes nothing about the air', () => {
  const air = heated(heated(stuffy, 5, now), 3, now)
  assert.deepEqual(airAt(air, now), airAt(stuffy, now))
})

test('an open window is fast, cold and fresh, and a tilted one is neither', () => {
  assert.ok(airAt(stuffy, now).fresh < GLASS_STEAMS_UP_BELOW)
  const open = airAt(windowTurned(stuffy, 'open', now).air, later(2))
  const tilted = airAt(windowTurned(stuffy, 'tilted', now).air, later(2))
  assert.ok(open.fresh > 0.95 && open.degrees < BREATH_SHOWS_BELOW)
  assert.ok(open.degrees > OUTSIDE_DEGREES)
  assert.ok(tilted.fresh < 0.4 && tilted.degrees > BREATH_SHOWS_BELOW)
})

const airing = (air: Air, minutes: number) =>
  windowTurned(windowTurned(air, 'open', now).air, 'closed', later(minutes))
    .aired

test('airing properly takes a while, stale air and the heating off', () => {
  const off = heated(stuffy, 0, now)
  assert.deepEqual(airing(off, 2), { minutes: 2, done: true, bill: 0 })
  assert.equal(airing(off, 0.1)?.done, false)
  const { air } = windowTurned(
    windowTurned(off, 'open', now).air,
    'closed',
    later(2),
  )
  const again = windowTurned(air, 'open', later(2)).air
  assert.equal(windowTurned(again, 'closed', later(4)).aired?.done, false)
})

test('heating the street costs a little, and nothing while nobody is home', () => {
  assert.equal(airing(stuffy, 0.3)?.bill, 0)
  assert.equal(airing(stuffy, 1)?.bill, 1)
  assert.equal(airing(stuffy, 20)?.bill, MAX_BILL)
  assert.equal(airing(stuffy, 600)?.bill, 0)
})

test('nobody is praised for airing with the heating on', () => {
  for (const minutes of [0.5, 5, 600])
    assert.equal(airing(stuffy, minutes)?.done, false, String(minutes))
})

test('only closing a wide open window counts', () => {
  const tilted = windowTurned(stuffy, 'tilted', now)
  assert.equal(tilted.aired, null)
  assert.equal(windowTurned(tilted.air, 'closed', later(5)).aired, null)
  const open = windowTurned(stuffy, 'open', now).air
  assert.ok(windowTurned(open, 'tilted', later(5)).aired)
})

test('the diary takes sides', () => {
  assert.match(
    airedLine('Anna', { minutes: 1, done: true, bill: 2 }) ?? '',
    /heated the street for 1 minute\./,
  )
  assert.match(
    airedLine('Anna', { minutes: 3, done: true, bill: 0 }) ?? '',
    /properly/,
  )
  assert.equal(airedLine('Anna', { minutes: 0, done: false, bill: 0 }), null)
  assert.equal(
    heatingLine({ name: 'Anna', dial: 5 }, { name: 'Ben', dial: 0 }),
    'Anna turned the heating to 5. Ben had it off.',
  )
  assert.equal(
    heatingLine({ name: 'Ben', dial: 0 }, null),
    'Ben turned the heating off.',
  )
})
