import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FOND,
  PET_FURIOUS,
  PET_GRUDGES,
  PET_RELIEF_EVERY_MS,
  SOOTHES,
  afterPetDeed,
  annoyedBy,
  petAngerNow,
  petGrudgeTitle,
  soothed,
  ventedAt,
  withPetMood,
} from './petAnger.ts'
import type { PetGrudgeKind } from './petAnger.ts'

const MINUTE = 60_000
const KINDS = Object.keys(PET_GRUDGES) as Array<PetGrudgeKind>

test('losing the evening is enough for a cloud, and it passes by itself', () => {
  const mood = annoyedBy(FOND, { kind: 'picked', at: 0 })
  assert.ok(petAngerNow(mood, 0) >= PET_FURIOUS)
  assert.ok(petAngerNow(mood, 5 * MINUTE) > 0)
  assert.equal(petAngerNow(mood, 15 * MINUTE), 0)
})

test('calling it again and again is one disappointment', () => {
  const once = annoyedBy(FOND, { kind: 'ignored', at: 0 })
  assert.equal(annoyedBy(once, { kind: 'ignored', at: 2_000 }), once)
  const later = annoyedBy(once, { kind: 'ignored', at: 30_000 })
  assert.ok(later.level > once.level)
})

test('what you got over is not brought up again', () => {
  const old = annoyedBy(FOND, { kind: 'ignored', at: 0 })
  const mood = annoyedBy(old, { kind: 'refused', at: 60 * MINUTE })
  assert.deepEqual(
    mood.grudges.map(({ kind }) => kind),
    ['refused'],
  )
})

test('nobody stays angry with it on their lap', () => {
  let mood = FOND
  for (const [at, kind] of KINDS.entries()) mood = annoyedBy(mood, { kind, at })
  assert.deepEqual(soothed(mood, SOOTHES.lap, 10), { ...FOND, at: 10 })
})

test('letting it out helps now and then, and never settles it', () => {
  let mood = annoyedBy(FOND, { kind: 'picked', at: 0 })
  const once = ventedAt(mood, 0)
  assert.ok(once.level < mood.level)
  assert.equal(ventedAt(once, 1_000), once)
  mood = annoyedBy(FOND, { kind: 'ignored', at: 0 })
  assert.ok(petAngerNow(ventedAt(mood, PET_RELIEF_EVERY_MS), 0) > 0)
})

test('a refused meal annoys, a loved one soothes, and a chore does neither', () => {
  const annoyed = afterPetDeed(FOND, 'refused', 0)
  assert.equal(annoyed.level, PET_GRUDGES.refused)
  assert.equal(afterPetDeed(annoyed, 'loved', 1).level, 0)
  assert.equal(afterPetDeed(annoyed, 'chore', 1), annoyed)
  // Nothing to forgive, so nothing to write down.
  assert.equal(afterPetDeed(FOND, 'loved', 1), FOND)
})

test('moods that stay the same are not stored', () => {
  const id = 'anna' as Parameters<typeof withPetMood>[1]
  assert.equal(
    withPetMood(undefined, id, (mood) => mood),
    undefined,
  )
  const moods = withPetMood(undefined, id, (mood) =>
    annoyedBy(mood, { kind: 'box', at: 0 }),
  )
  assert.equal(moods?.[id].level, PET_GRUDGES.box)
})

test('every grudge has a title', () => {
  for (const kind of KINDS)
    assert.ok(petGrudgeTitle({ kind, at: 0 }, 'cat', 'Ben').length > 5)
})
