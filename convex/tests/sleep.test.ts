import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_DAY, GAME_HOUR } from '../lib/clock.ts'
import {
  BOTTLE_SPOTS,
  MACHINE_FULL_AT_CENTS,
  FIND_EVERY_MS,
  FAR_SPOTS,
  FINDS,
  FIND_SPOTS,
  BAGS,
  MAX_BAG,
  TRUNK_HOLDS,
  bagFor,
  MAX_FINDS,
  REFILL_MS,
  bottlesAt,
  cashIn,
  count,
  energyLevel,
  findsFor,
  intoBag,
  intoTrunk,
  roomOn,
  isNear,
  isTired,
  lastSleepLasted,
  skippedAsleep,
  worth,
} from '../lib/sleep.ts'

const now = 1_800_000_000_000
const MINUTE = 60_000
const HOUR = 60 * MINUTE

test('nothing stored means rested', () => {
  assert.equal(energyLevel(undefined, undefined, now), 100)
  assert.equal(energyLevel(undefined, now - HOUR, now), 100)
})

test('energy lasts sixteen hours in the game and never drops below nothing', () => {
  const energy = { level: 100, at: now }
  assert.equal(energyLevel(energy, null, now + 8 * GAME_HOUR), 50)
  assert.equal(energyLevel(energy, null, now + 72 * HOUR), 0)
  assert.equal(energyLevel(energy, null, now - HOUR), 100)
})

test('ten minutes asleep are enough, from however little was left', () => {
  const energy = { level: 100, at: now }
  const bed = now + 8 * GAME_HOUR
  assert.equal(energyLevel(energy, bed, bed), 50)
  assert.equal(energyLevel(energy, bed, bed + 2 * MINUTE), 70)
  assert.equal(energyLevel(energy, bed, bed + 10 * MINUTE), 100)
  const late = now + 72 * HOUR
  assert.equal(energyLevel(energy, late, late + 5 * MINUTE), 50)
  assert.equal(energyLevel(energy, late, late + 10 * MINUTE), 100)
})

test('tired starts at a quarter', () => {
  assert.equal(isTired(25), true)
  assert.equal(isTired(25.1), false)
})

test('a place has the same one to five bottles until it is emptied', () => {
  BOTTLE_SPOTS.forEach((_, spot) => {
    const bottles = bottlesAt(spot, undefined, now)
    assert.ok(bottles.length >= 1 && bottles.length <= 5)
    assert.deepEqual(bottlesAt(spot, undefined, now + HOUR), bottles)
    assert.deepEqual(bottlesAt(spot, now + REFILL_MS, now), [])
    assert.ok(bottlesAt(spot, now + REFILL_MS, now + REFILL_MS).length > 0)
  })
})

test('there are no bottles in places that do not exist', () => {
  for (const spot of [-1, 0.5, BOTTLE_SPOTS.length, NaN])
    assert.deepEqual(bottlesAt(spot, undefined, now), [])
})

test('a bag holds no more than it can', () => {
  const full = intoBag({ beer: MAX_BAG - 1 }, ['can', 'can'])
  assert.equal(count(full), MAX_BAG)
  assert.equal(full.can, 1)
  assert.equal(count(intoBag(full, ['water'])), MAX_BAG)
})

test('a bike and a scooter take more than a bag, and the bike the most', () => {
  assert.equal(roomOn(undefined), MAX_BAG)
  assert.equal(roomOn('drive'), MAX_BAG)
  assert.ok(roomOn('e-scooter') > MAX_BAG)
  assert.ok(roomOn('e-bike') > roomOn('e-scooter'))
  const more = intoBag({ can: MAX_BAG }, ['beer', 'beer'], MAX_BAG + 1)
  assert.equal(count(more), MAX_BAG + 1)
  assert.equal(count(intoBag(more, ['can'])), MAX_BAG + 1)
})

test('a bag that is full is swapped for the next size', () => {
  assert.deepEqual([0, BAGS[0].holds].map(bagFor), [0, 0])
  assert.deepEqual([BAGS[0].holds + 1, BAGS[1].holds].map(bagFor), [1, 1])
  assert.deepEqual([BAGS[1].holds + 1, MAX_BAG].map(bagFor), [2, 2])
})

test('the car takes what fits, and the rest stays in the bag', () => {
  const all = intoTrunk({ can: 3, beer: 2 }, undefined)
  assert.deepEqual([count(all.left), all.trunk], [0, { can: 3, beer: 2 }])
  const some = intoTrunk({ can: 1, water: 5 }, { beer: TRUNK_HOLDS - 3 })
  assert.deepEqual([count(some.left), count(some.trunk)], [3, TRUNK_HOLDS])
  const none = intoTrunk({ can: 1 }, some.trunk)
  assert.deepEqual([none.left, count(none.trunk)], [{ can: 1 }, TRUNK_HOLDS])
})

test('Pfand pays whole euros and keeps the spare cents', () => {
  const bag = { can: 3, water: 2, beer: 1 }
  assert.equal(worth(bag), 113)
  const first = cashIn(bag, { change: undefined, paid: undefined, now })
  assert.deepEqual([first.euros, first.change, count(first.left)], [1, 13, 0])
  const second = cashIn(
    { can: 3, water: 1 },
    { change: first.change, paid: first.paid, now: now + MINUTE },
  )
  assert.deepEqual([second.euros, second.change], [1, 3])
  assert.deepEqual(second.paid, { from: now, cents: 203 })
})

test('the machine is full after its daily limit, and keeps nobody’s bottles', () => {
  const paid = { from: now, cents: MACHINE_FULL_AT_CENTS - 30 }
  const last = cashIn({ can: 2 }, { change: 0, paid, now: now + HOUR })
  assert.deepEqual([last.cents, last.left.can], [25, 1])
  const full = { from: now, cents: MACHINE_FULL_AT_CENTS }
  const none = cashIn({ can: 1 }, { change: 0, paid: full, now: now + HOUR })
  assert.deepEqual([none.cents, none.left.can], [0, 1])
  const next = cashIn(
    { can: 1 },
    { change: 0, paid: full, now: now + GAME_DAY },
  )
  assert.equal(next.cents, 25)
})

test('finds turn up one by one while someone sleeps, each in its own place', () => {
  assert.deepEqual(findsFor(null, [], now), [])
  assert.equal(findsFor(now, [], now + FIND_EVERY_MS - 1).length, 2)
  assert.equal(findsFor(now, [], now + FIND_EVERY_MS).length, 4)
  const all = findsFor(now, [], now + GAME_DAY)
  assert.equal(all.length, MAX_FINDS)
  assert.equal(new Set(all.map(({ x, z }) => `${x} ${z}`)).size, MAX_FINDS)
  assert.equal(new Set(all.map(({ kind }) => kind)).size, MAX_FINDS)
  assert.deepEqual(
    findsFor(now, [0, 3], now + GAME_DAY),
    all.filter(({ number }) => number !== 0 && number !== 3),
  )
})

test('no night has anything twice, and in time everything turns up somewhere', () => {
  const [kinds, places] = [new Set<string>(), new Set<string>()]
  for (let night = 0; night < 300; night++) {
    const since = now + night * 7_919_000
    const all = findsFor(since, [], since + GAME_DAY)
    const [what, where] = [
      all.map(({ kind }) => kind),
      all.map(({ x, z }) => `${x} ${z}`),
    ]
    assert.equal(new Set(what).size, MAX_FINDS)
    assert.equal(new Set(where).size, MAX_FINDS)
    what.forEach((one) => kinds.add(one))
    where.forEach((one) => places.add(one))
  }
  assert.equal(kinds.size, Object.keys(FINDS).length)
  assert.equal(places.size, FIND_SPOTS.length + FAR_SPOTS.length)
})

test('every place in town is a different one, and near means a few steps', () => {
  const places = [...BOTTLE_SPOTS, ...FIND_SPOTS, ...FAR_SPOTS]
  assert.equal(new Set(places.map((one) => JSON.stringify(one))).size, 43)
  assert.ok(isNear({ x: 0, z: 0 }, { x: 5, z: 4 }))
  assert.ok(!isNear({ x: 0, z: 0 }, { x: 6, z: 6 }))
})

test('a sleep that ran fast counts in days, and rests faster too', () => {
  const clock = { racesSince: now + MINUTE }
  const until = now + 10 * MINUTE
  const skippedMs = skippedAsleep({}, now, clock, until)
  const slept = { from: now, to: until }
  assert.equal(lastSleepLasted({ slept, skippedMs }), 3 * GAME_DAY + MINUTE)
  assert.equal(skippedAsleep({ skippedMs }, now, {}, until + HOUR), skippedMs)
  assert.equal(skippedAsleep({ skippedMs }, null, clock, until), 0)

  const empty = { level: 0, at: now }
  const halfMinute = skippedAsleep({}, now, { racesSince: now }, now + 30_000)
  assert.equal(energyLevel(empty, now, now + 30_000), 5)
  assert.equal(energyLevel(empty, now, now + 30_000, halfMinute), 50)
})

test('a full rest takes a minute, and a night of eight hours', () => {
  const until = now + MINUTE
  const skippedMs = skippedAsleep({}, now, { racesSince: now }, until)
  const slept = { from: now, to: until }
  assert.equal(energyLevel({ level: 0, at: now }, now, until, skippedMs), 100)
  assert.equal(lastSleepLasted({ slept, skippedMs }), 8 * GAME_HOUR)
})
