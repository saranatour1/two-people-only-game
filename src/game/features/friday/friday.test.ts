import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { GAME_DAY, GAME_HOUR } from '../../../../convex/lib/clock.ts'
import { PUB, REACH } from '../../../../convex/lib/drinks.ts'
import { gameDate, isOpenAt } from '../../../../convex/lib/hours.ts'
import { loadTown } from '../../outdoors/town.ts'
import { BLOCKS as PUB_BLOCKS } from '../drinks/places.ts'
import { whereabouts } from '../people/routes.ts'
import { BLOCKS, REGULARS, SEATS } from './places.ts'
import { isFridayBeer, lastFriday } from './time.ts'

const { from, to } = lastFriday(1_798_281_650_000)
const WEEK = 7 * GAME_DAY

test('it is every Friday evening, while the pub is open', () => {
  assert.equal(gameDate(from).getUTCDay(), 5)
  assert.equal(gameDate(from).getUTCHours(), 18)
  for (let at = from - GAME_DAY; at < from + 2 * WEEK; at += GAME_HOUR / 2) {
    const isEvening =
      gameDate(at).getUTCDay() === 5 && gameDate(at).getUTCHours() >= 18
    assert.equal(isFridayBeer(at), isEvening)
    if (isEvening) assert.ok(isOpenAt('pub', at))
  }
})

test('the pub serves everyone at the table', () => {
  for (const { x, z } of SEATS)
    assert.ok(Math.hypot(x - PUB.x, z - PUB.z) < REACH)
})

test('the regulars sit there from start to end, each in a place of their own', () => {
  for (const at of [from, (from + to) / 2, to - 1_000]) {
    const seated = Object.keys(REGULARS).map((id) =>
      whereabouts(id, at / 1000)!,
    )
    assert.ok(seated.every(({ sits }) => sits))
    assert.equal(new Set(seated.map(({ z }) => z)).size, seated.length)
    for (const { turn } of seated)
      assert.ok(Math.abs(turn - Math.PI / 2) < 1e-9)
  }
  for (const id of Object.keys(REGULARS))
    assert.ok(!whereabouts(id, from / 1000 + 86_400 / 12)!.sits)
})

test('they walk there and back without a jump or a wall', async () => {
  const town = JSON.parse(readFileSync('src/assets/soltau/town.json', 'utf8'))
  globalThis.fetch = async () => Response.json(town)
  const { inBuilding } = await loadTown()
  const solid = [...PUB_BLOCKS, BLOCKS[0], BLOCKS[2]]
  for (const id of Object.keys(REGULARS))
    for (const week of [0, 1, 2]) {
      const start = (from + week * WEEK) / 1000 - 400
      const end = (to + week * WEEK) / 1000 + 400
      let last = whereabouts(id, start)!
      for (let at = start; at < end; at += 0.5) {
        const next = whereabouts(id, at)!
        const where = `${id} at ${next.x}, ${next.z}`
        assert.ok(Math.hypot(next.x - last.x, next.z - last.z) < 0.7, where)
        assert.equal(inBuilding(next.x, next.z), undefined, where)
        assert.ok(
          !solid.some(
            ({ x, z, w, d }) =>
              Math.abs(x - next.x) < w / 2 + 0.2 &&
              Math.abs(z - next.z) < d / 2 + 0.2,
          ),
          where,
        )
        last = next
      }
    }
})
