import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ABANDONED_AFTER_MS,
  FLEES_AT_FEAR,
  RACES_FOR_MS,
  TOOL_FOR,
  dampAt,
  fearAt,
  isDone,
  isRacing,
  rollFearOfWater,
  fearAfterMove,
  scratchesGrabbed,
  stepOf,
  washAt,
  coatAfterMove,
} from './bath.ts'
import type { Bath, Wash } from './bath.ts'

const dry = { wet: 0, foam: 0, soaped: false }
const now = 1_000_000
const calm = { level: 0, at: now }
const wash = {
  ...dry,
  by: 'anna' as Wash['by'],
  since: now,
  until: now + ABANDONED_AFTER_MS,
  fear: calm,
  out: false,
  escapes: 0,
}

test('the tool for each step gets it clean and dry in a minute or so', () => {
  let coat = dry
  const steps: Array<string> = []
  let moves = 0
  while (!isDone(coat)) {
    const step = stepOf(coat)
    if (step !== steps.at(-1)) steps.push(step)
    coat = coatAfterMove(coat, TOOL_FOR[step])
    assert.ok(++moves < 40)
  }
  assert.deepEqual(steps, ['wet', 'soap', 'rinse', 'dry'])
  assert.ok(moves > 15)
})

test('shampoo needs wet fur, and a towel no foam', () => {
  assert.deepEqual(coatAfterMove(dry, 'shampoo'), dry)
  const foamy = { wet: 100, foam: 50, soaped: true }
  assert.deepEqual(coatAfterMove(foamy, 'towel'), foamy)
  assert.deepEqual(coatAfterMove(foamy, 'stroke'), foamy)
})

test('a pet that hates water panics soon, and one that likes it does not', () => {
  const showersUntilPanic = (minds: number) => {
    let fear = calm
    for (let count = 1; count <= 60; count++) {
      const at = now + count * 700
      const how = { tool: 'shower', place: 'back', minds } as const
      fear = fearAfterMove(fear, how, at, () => 0.5)
      if (fear.level >= FLEES_AT_FEAR) return count
    }
    return Infinity
  }
  assert.ok(showersUntilPanic(1.4) < 12)
  assert.ok(showersUntilPanic(1) < 16)
  // Longer than a whole bath takes.
  assert.ok(showersUntilPanic(0.4) > 14)
})

test('stroking calms it, most of all where it loves it', () => {
  const fear = { level: 60, at: now }
  const touch = { loves: 'chin', hates: 'belly' } as const
  const after = (place: 'chin' | 'belly' | 'back') =>
    fearAfterMove(
      fear,
      { tool: 'stroke', place, minds: 1, touch },
      now,
      () => 0.5,
    ).level
  assert.ok(after('chin') < after('back'))
  assert.ok(after('back') < 60)
  assert.ok(after('belly') > 60)
})

test('anybody can get water in the ear', () => {
  const how = { tool: 'shower', place: 'back', minds: 0.3 } as const
  assert.ok(fearAfterMove(calm, how, now, () => 0).level > 50)
})

test('cats mind water more often than dogs', () => {
  const minds = (species: 'cat' | 'dog') =>
    Array.from({ length: 100 }, (_, i) =>
      rollFearOfWater(species, () => i / 100),
    ).filter((one) => one >= 1).length
  assert.ok(minds('cat') > 60 && minds('cat') < 80)
  assert.ok(minds('dog') > 20 && minds('dog') < 40)
})

test('fear goes away by itself, and so does the risk of picking it up', () => {
  const fear = { level: 50, at: now }
  assert.equal(fearAt(fear, now), 50)
  assert.ok(fearAt(fear, now + 10_000) < 40)
  assert.equal(fearAt(fear, now + 600_000), 0)
  assert.equal(
    scratchesGrabbed('cat', 75, () => 0.5),
    true,
  )
  assert.equal(
    scratchesGrabbed('cat', 0, () => 0),
    false,
  )
})

test('a bath that nobody goes on with is over', () => {
  assert.equal(washAt(undefined, now), null)
  assert.equal(washAt({ now: wash }, now), wash)
  assert.equal(washAt({ now: wash }, now + ABANDONED_AFTER_MS), null)
})

test('it only races right after it got out', () => {
  const bath: Bath = {
    now: { ...wash, out: true },
    panic: { at: now, seed: 1 },
  }
  assert.equal(isRacing(bath, now + 1), true)
  assert.equal(isRacing(bath, now + RACES_FOR_MS), false)
  assert.equal(isRacing({ ...bath, now: wash }, now + 1), false)
  assert.equal(isRacing(undefined, now), false)
})

test('a wet pet dries by itself', () => {
  assert.equal(dampAt(undefined, now), 0)
  assert.equal(dampAt({ level: 100, at: now }, now), 100)
  assert.equal(dampAt({ level: 100, at: now }, now + 600_000), 0)
})
