import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHIFTS } from '../lib/catalog.ts'
import { GAME_DAY, GAME_HOUR, GAME_MINUTE } from '../lib/clock.ts'
import {
  HOURS,
  closedNow,
  isOpenAt,
  isSunday,
  isWorthATrip,
  jobClosed,
  jobStarts,
  noWork,
  opensAgain,
  opensNext,
} from '../lib/hours.ts'
import type { OpensId } from '../lib/hours.ts'

const ALL = Object.keys(HOURS) as Array<OpensId>
const sunday =
  Array.from({ length: 7 }, (_, day) => (9_000 + day) * GAME_DAY).find(
    isSunday,
  ) ?? NaN
const monday = sunday + GAME_DAY
const saturday = sunday - GAME_DAY

test('one day in seven is a Sunday, from midnight to midnight', () => {
  const week = Array.from({ length: 7 }, (_, day) => sunday + day * GAME_DAY)
  assert.deepEqual(week.map(isSunday), [true, ...Array(6).fill(false)])
  assert.ok(isSunday(monday - 1))
  assert.ok(!isSunday(sunday - 1))
})

test('everything is shut all Sunday', () => {
  for (const id of ALL)
    for (let hour = 0; hour < 24; hour++) {
      assert.ok(!isOpenAt(id, sunday + hour * GAME_HOUR), `${id} at ${hour}`)
      assert.equal(
        closedNow(id, sunday + hour * GAME_HOUR),
        'Closed on Sundays',
      )
    }
})

test('on other days they open and close by the clock', () => {
  for (const id of ALL) {
    const opens = monday + HOURS[id].from * GAME_HOUR
    const closes = monday + HOURS[id].to * GAME_HOUR
    assert.ok(!isOpenAt(id, opens - 1), id)
    assert.ok(isOpenAt(id, opens), id)
    assert.ok(isOpenAt(id, closes - 1), id)
    assert.ok(!isOpenAt(id, closes), id)
    assert.equal(closedNow(id, opens), null)
  }
})

test('a closed door says when it opens again', () => {
  const at = (day: number, hour: number) =>
    closedNow('market', day + hour * GAME_HOUR)
  assert.equal(at(monday, 6), 'Closed until 07:00')
  assert.equal(at(monday, 23), 'Closed until 07:00')
  assert.equal(at(saturday, 23), 'Closed until Monday, 07:00')
})

test('the map says it in fewer words', () => {
  const at = (day: number, hour: number) =>
    opensAgain('market', day + hour * GAME_HOUR)
  assert.equal(at(monday, 6), 'Opens 07:00')
  assert.equal(at(monday, 12), null)
  assert.equal(at(monday, 23), 'Opens Tue 07:00')
  assert.equal(at(saturday, 23), 'Opens Mon 07:00')
  assert.equal(at(sunday, 12), 'Opens Mon 07:00')
})

test('it is open at the moment that it names', () => {
  for (const id of ALL)
    for (let at = saturday; at < monday + GAME_DAY; at += 20 * GAME_MINUTE) {
      if (isOpenAt(id, at)) continue
      const opens = opensNext(id, at)
      assert.ok(opens > at && isOpenAt(id, opens), id)
      assert.ok(!isOpenAt(id, opens - 1), id)
    }
})

test('no job starts after hours or on a Sunday', () => {
  for (const { id } of SHIFTS) {
    for (let hour = 0; hour < 24; hour++)
      assert.equal(
        jobClosed(id, sunday + hour * GAME_HOUR),
        'No work on Sundays',
      )
    for (const hour of [0, 3, 5])
      assert.ok(jobClosed(id, monday + hour * GAME_HOUR), `${id} at ${hour}`)
  }
  const openAt = (hour: number) =>
    SHIFTS.filter(({ id }) => !jobClosed(id, monday + hour * GAME_HOUR)).map(
      ({ id }) => id,
    )
  assert.deepEqual(openAt(12), [
    'flyers',
    'cafe',
    'luggage',
    'spit',
    'shelves',
    'guard',
  ])
  assert.deepEqual(openAt(18), [
    'flyers',
    'cafe',
    'luggage',
    'spit',
    'shelves',
    'night',
  ])
  assert.deepEqual(openAt(23), ['spit', 'night'])
  assert.equal(jobClosed('flyers', monday), 'No work until 08:00')
  assert.equal(jobStarts('flyers', sunday), 'Starts Mon 08:00')
  assert.equal(jobStarts('flyers', monday + 8 * GAME_HOUR), null)
})

test('there is no work at all only while every job is over', () => {
  const at = (day: number, hour: number) => noWork(day + hour * GAME_HOUR)
  assert.equal(at(monday, 5), 'No work until 06:00')
  assert.equal(at(monday, 6), null)
  assert.equal(at(monday, 21), null)
  assert.equal(at(monday, 23), null)
  assert.equal(at(monday, 24), 'No work until 06:00')
  assert.equal(at(sunday, 12), 'No work on Sundays')
})

test('nobody is sent to a place that is shut', () => {
  const noon = 12 * GAME_HOUR
  assert.ok(!isWorthATrip('doner', sunday + noon))
  assert.ok(!isWorthATrip('offices', sunday + noon))
  assert.ok(isWorthATrip('doner', monday + noon))
  assert.ok(isWorthATrip('tiergarten', sunday + noon))
})
