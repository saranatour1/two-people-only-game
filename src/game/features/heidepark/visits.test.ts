import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOLK } from '../../../../convex/lib/people.ts'
import { VISITORS, worldOf } from '../people/outings.ts'
import { onFriday } from '../people/routes.ts'
import { GAME_DAY } from '../../../../convex/lib/clock.ts'
import { lastFriday } from '../friday/time.ts'
import { inPark } from './layout.ts'
import { bumps } from './solid.ts'
import { VISITS, atPark } from './visits.ts'

const START = 1_798_000_000
const walkers = VISITORS.filter((id) => !('stall' in VISITS[id]))

test('everyone at the park is one of the townspeople', () => {
  for (const id of VISITORS) assert.ok(id in FOLK, id)
})

test('about half of them are at the park at any time, and everyone goes', () => {
  const been = new Set<string>()
  for (let s = 0; s < 3_600; s += 30) {
    const there = VISITORS.filter((id) => worldOf(id, START + s) === 'park')
    there.forEach((id) => been.add(id))
    assert.ok(there.length >= 4 && there.length <= 7, `${there.length} at ${s}`)
  }
  assert.equal(been.size, VISITORS.length)
})

test('nobody is at the park while expected at the Friday table', () => {
  const { from, to } = lastFriday(9_000 * GAME_DAY)
  for (const id of VISITORS)
    for (let s = from / 1000 - 400; s < to / 1000 + 400; s += 5)
      if (onFriday(id, s)) assert.equal(worldOf(id, s), 'town', `${id} ${s}`)
})

test('they stay in the park and walk around everything in it', () => {
  for (const id of walkers)
    for (let s = 0; s < 1_500; s += 0.5) {
      const at = atPark(id, START + s)
      if (at.rides) continue
      const where = `${id} at ${at.x}, ${at.z}`
      assert.ok(inPark(at), where)
      assert.ok(!bumps(at, 0.25), where)
    }
})

test('they walk, and only jump to get on and off a ride', () => {
  for (const id of walkers) {
    let last = atPark(id, START)
    for (let s = 0.1; s < 1_500; s += 0.1) {
      const at = atPark(id, START + s)
      const gone = Math.hypot(at.x - last.x, at.z - last.z)
      const steps = Boolean(at.rides) !== Boolean(last.rides)
      const most = steps ? 25 : at.rides ? 4 : 0.2
      assert.ok(gone <= most, `${id} goes ${gone} m at ${s}`)
      last = at
    }
  }
})

test('everyone with a favourite ride gets on it', () => {
  for (const id of walkers) {
    const visit = VISITS[id]
    if ('stall' in visit) continue
    let rode = 0
    let walked = 0
    for (let s = 0; s < 2_160; s++) {
      const at = atPark(id, START + s)
      if (at.rides) rode++
      if (at.speed) walked++
    }
    assert.ok(rode > 100, `${id} rides ${rode} s`)
    assert.ok(walked > 60, `${id} walks ${walked} s`)
  }
})
