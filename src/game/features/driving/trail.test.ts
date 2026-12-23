import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newTrail } from './trail.ts'

const START = { x: 0, z: 0, turn: 0 }

test('a parked car stays where it is', () => {
  const trail = newTrail(START)
  assert.deepEqual(trail.at(5_000), { ...START, speed: 0 })
})

test('it rolls on evenly, although the news comes late and early', () => {
  const trail = newTrail(START)
  const late = [0, 60, 10, 100, 30, 0, 90, 20]
  const news = Array.from({ length: 40 }, (_, index) => ({
    at: 10_000 + index * 320 + late[index % late.length],
    z: index * 3.2,
  }))
  const speeds: Array<number> = []
  let z = 0
  for (let now = 10_000; now < 22_000; now += 16) {
    while (news[0] && news[0].at <= now)
      trail.push({ ...START, z: news.shift()!.z }, now)
    const shown = trail.at(now)
    // Never backwards, and never in leaps.
    assert.ok(shown.z >= z && shown.z - z < 0.4, `${shown.z - z}`)
    z = shown.z
    if (now > 12_000) speeds.push(shown.speed)
  }
  // 10 metres a second.
  assert.ok(Math.min(...speeds) > 8 && Math.max(...speeds) < 12.5)
})

test('it sets off slowly after a long wait, and arrives', () => {
  const trail = newTrail(START)
  trail.push({ ...START, z: 1 }, 60_000)
  assert.equal(trail.at(60_000).z, 0)
  assert.ok(trail.at(60_250).z < 1)
  assert.deepEqual(trail.at(61_000), { ...START, z: 1, speed: 0 })
})

test('it turns the short way round', () => {
  const trail = newTrail({ ...START, turn: 3.1 })
  trail.push({ ...START, turn: -3.1 }, 1_000)
  const { turn } = trail.at(1_450)
  assert.ok(Math.abs(turn) > 3.1)
})

test('somewhere else altogether, it does not drive there', () => {
  const trail = newTrail(START)
  trail.push({ x: 300, z: 0, turn: 1 }, 1_000)
  assert.deepEqual(trail.at(1_000), { x: 300, z: 0, turn: 1, speed: 0 })
})

test('news that comes much too late does not make it jump', () => {
  const trail = newTrail({ x: 0, z: 0, turn: 0 })
  // At 10 m/s, told every 320 ms, once with half a second of silence.
  const news = [0, 320, 640, 960, 1280, 2230, 2250, 2560, 2880, 3200]
  let before = 0
  for (let now = 0; now <= 4200; now += 16) {
    while (news.length && news[0] <= now) {
      const at = news.shift()!
      trail.push({ x: 0, z: at / 100, turn: 0 }, now)
    }
    const { z } = trail.at(now)
    assert.ok(z - before >= 0 && z - before < 0.5, `${z - before} m at ${now}`)
    before = z
  }
  assert.ok(before > 31.9)
})
