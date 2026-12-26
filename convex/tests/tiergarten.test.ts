import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BENCHES,
  MINUTES,
  RELAXED_MS,
  benchAt,
  isRelaxed,
  memory,
  nextMinute,
  satDown,
} from '../lib/tiergarten.ts'
import type { Rest } from '../lib/tiergarten.ts'

const NOW = 1_800_000_000_000
const MINUTE = 60_000

test('three minutes on a bench relax you, one after the other', () => {
  let rest: Rest = satDown(undefined, NOW)
  let now = NOW
  while (nextMinute(rest, now) !== null) {
    assert.ok(nextMinute(rest, now)! > MINUTE * 0.9)
    assert.equal(isRelaxed(rest, now), false)
    now += MINUTE
    assert.equal(nextMinute(rest, now), 0)
    rest = { minutes: rest.minutes + 1, at: now }
  }
  assert.equal(rest.minutes, MINUTES)
  assert.equal(now - NOW, MINUTES * MINUTE)
  assert.ok(isRelaxed(rest, now))
})

test('getting up in between only costs you the minute you were in', () => {
  const rest = satDown({ minutes: 2, at: NOW }, NOW + 5 * MINUTE)
  assert.equal(rest.minutes, 2)
  assert.ok(nextMinute(rest, NOW + 5 * MINUTE)! > 0)
})

test('nobody gets more out of sitting down again', () => {
  const done = { minutes: MINUTES, at: NOW }
  const later = NOW + RELAXED_MS - 1
  assert.equal(satDown(done, later), done)
  assert.equal(nextMinute(satDown(done, later), later), null)
})

test('it wears off, and then you may relax again', () => {
  const done = { minutes: MINUTES, at: NOW }
  const later = NOW + RELAXED_MS
  assert.equal(isRelaxed(done, later), false)
  assert.deepEqual(satDown(done, later), { minutes: 0, at: later })
  assert.deepEqual(satDown({ minutes: 1, at: NOW }, later), {
    minutes: 0,
    at: later,
  })
})

test('only the benches count as benches', () => {
  for (const bench of BENCHES) {
    assert.equal(benchAt(bench), bench)
    assert.equal(benchAt({ x: bench.x + 0.5, z: bench.z + 0.4 }), bench)
  }
  assert.equal(benchAt({ x: 0, z: 0 }), null)
  assert.equal(benchAt({ x: BENCHES[0].x + 2, z: BENCHES[0].z }), null)
})

test('the diary knows whether you were alone', () => {
  assert.match(memory('Anna', 'deer', 'Ben'), /^Anna and Ben /)
  assert.match(memory('Anna', 'owl', null), /^Anna .*owl/)
})
