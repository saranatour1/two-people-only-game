import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOWNSPEOPLE } from '../lib/townspeople.ts'
import { STRANGER } from '../lib/people.ts'
import { VISIT_FROM_POINTS, heatOf, offenceRule } from '../lib/police.ts'
import {
  NOTICED_FROM_BEHIND_M,
  INCORRUPTIBLE,
  STARES_FROM_SUSPICION,
  SHADY,
  SEEN_FROM_M,
  WONDERS_MS,
  chanceTheyBelieve,
  howClearlySeen,
  isInView,
  keepsQuiet,
  shadyValidator,
  suspicionAfter,
} from '../lib/witnesses.ts'
import type { ShadyKind } from '../lib/witnesses.ts'

const NORTH = { x: 0, z: 0, turn: 0 }
const calm = {
  seconds: 0.2,
  doing: [] as Array<ShadyKind>,
  isWondering: false,
  known: STRANGER,
}

test('people see what is in front of them, and hear what is right behind', () => {
  assert.ok(
    howClearlySeen(NORTH, { x: 0, z: 5 }) >
      howClearlySeen(NORTH, { x: 0, z: 12 }),
  )
  assert.equal(howClearlySeen(NORTH, { x: 0, z: SEEN_FROM_M }), 0)
  assert.equal(howClearlySeen(NORTH, { x: 0, z: -5 }), 0)
  assert.ok(howClearlySeen(NORTH, { x: 0, z: 0.5 - NOTICED_FROM_BEHIND_M }) > 0)
})

test('nobody sees through a house', () => {
  const wall = (_x: number, z: number) => z > 4 && z < 6
  assert.equal(isInView(NORTH, { x: 0, z: 3 }, wall), true)
  assert.equal(isInView(NORTH, { x: 0, z: 10 }, wall), false)
  assert.equal(isInView(NORTH, NORTH, wall), true)
})

test('an honest walk never looks suspicious, however long they watch', () => {
  assert.equal(suspicionAfter(0, { ...calm, sees: 1, seconds: 600 }), 0)
})

test('a crime out of sight is nobody’s business', () => {
  for (const kind of Object.keys(SHADY) as Array<ShadyKind>)
    assert.equal(
      suspicionAfter(0, { ...calm, sees: 0, did: kind, doing: [kind] }),
      0,
    )
})

test('a crime right in front of somebody ends on the phone, but not at once', () => {
  for (const did of [
    'shoplifting',
    'cone-theft',
    'graffiti',
    'pile',
  ] as const) {
    const first = suspicionAfter(0, {
      ...calm,
      sees: 0.2,
      did,
      isWondering: true,
    })
    assert.ok(first >= STARES_FROM_SUSPICION && first < 1, did)
    let level = first
    for (let ms = 0; ms < WONDERS_MS; ms += 200)
      level = suspicionAfter(level, { ...calm, sees: 0.2, isWondering: true })
    assert.equal(level, 1, did)
  }
})

test('whoever gets out of sight is forgotten again', () => {
  const after = suspicionAfter(0.9, { ...calm, sees: 0, seconds: 20 })
  assert.equal(after, 0)
})

test('it depends on what they think of you', () => {
  const doing: Array<ShadyKind> = ['sneaking']
  const seen = { ...calm, sees: 0.5, seconds: 1, doing }
  const enemy = { likes: -5 }
  const friend = { likes: 5 }
  assert.ok(
    suspicionAfter(0, { ...seen, known: enemy }) > suspicionAfter(0, seen),
  )
  assert.ok(chanceTheyBelieve(enemy) < chanceTheyBelieve(STRANGER))
  assert.ok(chanceTheyBelieve(STRANGER) < chanceTheyBelieve({ likes: 3 }))
  assert.equal(keepsQuiet(friend), true)
  assert.equal(keepsQuiet(STRANGER), false)
})

test('odd looks alone bring no police, a crime that was seen may', () => {
  const at = 0
  const heat = (...kinds: Array<string>) =>
    heatOf(
      kinds.map((kind) => ({ kind, at })),
      at,
    )
  assert.ok(heat('suspicious') < VISIT_FROM_POINTS)
  assert.ok(heat('graffiti', 'told-on') >= VISIT_FROM_POINTS)
  for (const { offence } of Object.values(SHADY))
    assert.notEqual(offenceRule(offence).text, offenceRule('nothing').text)
})

test('the validator knows every kind, and grandma is still in town', () => {
  assert.deepEqual(
    shadyValidator.members.map(({ value }) => value).sort(),
    Object.keys(SHADY).sort(),
  )
  for (const id of INCORRUPTIBLE)
    assert.ok(TOWNSPEOPLE.some((one) => one.id === id))
})
