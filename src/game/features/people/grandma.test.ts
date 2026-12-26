import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_HOUR } from '../../../../convex/lib/clock.ts'
import {
  FRONT_DOOR,
  LIVING_ROOM_WINDOW,
  homeStep,
} from '../../outdoors/places.ts'
import { nearestSpot } from '../../world/spot.ts'
import {
  ERRANDS,
  STAIRS_TAKE_S,
  ERRANDS_TAKE_S,
  WINDOW,
  herDay,
} from './grandma.ts'
import { whereabouts } from './routes.ts'

const HOUR = GAME_HOUR / 1000
const DAY = 24 * HOUR
const MIDNIGHT = 249_000 * DAY
const at = (hour: number) => MIDNIGHT + hour * HOUR
const everySecond = Array.from(
  { length: DAY },
  (_, second) => MIDNIGHT + second,
)

test('she is often at her window, and often is not', () => {
  const share = (what: string) =>
    everySecond.filter((second) => herDay(second).at === what).length / DAY
  assert.ok(share('window') > 0.45 && share('window') < 0.7)
  assert.ok(share('out') > 0.08, `out for ${share('out')}`)
  assert.ok(share('home') < 0.3)
})

test('she takes the stairs, and never jumps on the way', () => {
  let last = herDay(MIDNIGHT)
  for (const second of everySecond) {
    const now = herDay(second)
    if (now.at === 'out' && last.at === 'out')
      assert.ok(
        Math.hypot(now.spot.x - last.spot.x, now.spot.z - last.spot.z) < 1,
      )
    else if (now.at === 'out') assert.equal(last.at, 'way')
    else if (last.at === 'out') assert.equal(now.at, 'way')
    last = now
  }
})

test('she is back before the next thing, and every day is the same', () => {
  for (const [index, { from }] of ERRANDS.entries()) {
    const back = at(from) + ERRANDS_TAKE_S[index] + STAIRS_TAKE_S
    assert.equal(herDay(at(from) - STAIRS_TAKE_S - 1).at, 'window')
    assert.equal(herDay(at(from) + 1).at, 'out')
    assert.equal(herDay(back + 1).at, 'window')
    assert.deepEqual(
      whereabouts('grandma', at(from) + 30)!.x,
      whereabouts('grandma', at(from) + 30 + DAY)!.x,
    )
  }
})

test('a pet is never alone at her place', () => {
  for (const second of everySecond)
    assert.ok(['window', 'home'].includes(herDay(second, { minds: true }).at))
  const middle = at(ERRANDS[0].from) + 40
  assert.equal(herDay(middle + 5, { fetchedAt: middle }).at, 'window')
  assert.equal(herDay(at(ERRANDS[1].from) + 5, { fetchedAt: middle }).at, 'out')
})

test('on one errand she stops to look up at your window', () => {
  const stares = everySecond
    .map((second) => herDay(second))
    .find((her) => her.at === 'out' && her.spot.does === 'crossed')
  assert.ok(stares?.at === 'out')
  const { x, z, turn } = stares.spot
  const [dx, dz] = [LIVING_ROOM_WINDOW.x - x, LIVING_ROOM_WINDOW.z - z]
  const towards =
    (dx * Math.sin(turn) + dz * Math.cos(turn)) / Math.hypot(dx, dz)
  assert.ok(towards > 0.98 && Math.hypot(dx, dz) < 12)
})

test('at her window she never takes the key from your front door', () => {
  const spot = { y: 1, label: '', run: () => {} }
  const spots = [
    { ...spot, ...WINDOW.below, id: 'her' },
    { ...spot, ...FRONT_DOOR, id: 'home' },
  ]
  const use = (you: { x: number; z: number }) => nearestSpot(spots, you, 0)?.id
  for (const outfit of [0, 1] as const)
    assert.equal(use(homeStep(outfit)), 'home')
  for (let turn = 0; turn < Math.PI * 2; turn += 0.1)
    assert.equal(
      use({
        x: FRONT_DOOR.x + Math.sin(turn) * 3.2,
        z: FRONT_DOOR.z + Math.cos(turn) * 3.2,
      }),
      'home',
    )
  assert.equal(use(WINDOW.below), 'her')
})
