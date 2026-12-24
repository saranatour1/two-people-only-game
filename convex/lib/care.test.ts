import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_HOUR } from './clock.ts'
import {
  EXCUSES,
  PLACES,
  STARTING_AFFECTION,
  affectionAfter,
  affectionAt,
  answerToCall,
  beckonedBy,
  chanceBossBelieves,
  heldAt,
  bossMayCall,
  patienceAt,
  rollLovedAndHatedPlace,
  afterStroke,
  trustAfter,
  withExcuse,
} from './care.ts'

const HOUR = GAME_HOUR
const touch = { loves: 'chin', hates: 'belly' } as const

test('a flat with nothing stored has a pet that is fairly fond and patient', () => {
  assert.equal(affectionAt(undefined, 5), STARTING_AFFECTION)
  assert.equal(patienceAt(undefined, 5), 100)
})

test('affection fades slowly and stays between 0 and 100', () => {
  assert.equal(affectionAt({ level: 50, at: 0 }, 5 * HOUR), 40)
  assert.equal(affectionAt({ level: 50, at: 0 }, 500 * HOUR), 0)
  assert.equal(affectionAfter({ level: 99, at: 0 }, 9, 0).level, 100)
  assert.equal(affectionAfter({ level: 3, at: 0 }, -9, 0).level, 0)
})

test('every pet loves one place and hates another', () => {
  for (const one of [0, 0.3, 0.999])
    for (const other of [0, 0.5, 0.999]) {
      const rolls = [one, other]
      const { loves, hates } = rollLovedAndHatedPlace(() => rolls.shift()!)
      assert.ok(PLACES.includes(loves) && PLACES.includes(hates))
      assert.notEqual(loves, hates)
    }
})

const strokesUntilEnough = (place: 'chin' | 'back' | 'belly') => {
  let now: Omit<Parameters<typeof afterStroke>[0], 'touch'> = {}
  for (let count = 1; count < 200; count++) {
    const after = afterStroke({ ...now, touch }, place, 0)
    now = after
    if (after.feels === 'enough')
      return { count, affection: after.affection.level }
  }
  throw new Error('It never has enough')
}

test('it has enough sooner or later, depending on the place', () => {
  const [loved, liked, hated] = [
    strokesUntilEnough('chin'),
    strokesUntilEnough('back'),
    strokesUntilEnough('belly'),
  ]
  assert.ok(loved.count > liked.count && liked.count > hated.count)
  assert.ok(hated.count >= 2)
  assert.ok(loved.affection > liked.affection)
  assert.ok(hated.affection < STARTING_AFFECTION)
})

test('it warns you before it has had enough', () => {
  for (const place of ['chin', 'back', 'belly'] as const) {
    let now: Omit<Parameters<typeof afterStroke>[0], 'touch'> = {}
    let warnings = 0
    for (;;) {
      const after = afterStroke({ ...now, touch }, place, 0)
      if (after.feels === 'enough') break
      if (after.wary) warnings++
      else assert.equal(warnings, 0, 'it calms down by being stroked')
      now = after
    }
    assert.ok(warnings > 0, place)
  }
})

test('a pet is only held inside the flat', () => {
  const spot = { x: 4.4, z: 2.2, turn: 0.6, on: 'sofa' }
  assert.deepEqual(heldAt(spot), spot)
  const { x, z, turn } = heldAt({ x: Infinity, z: 900, turn: NaN })
  assert.deepEqual([x, z, turn], [0, 5, 0])
})

test('patience comes back with time', () => {
  assert.equal(patienceAt({ level: 0, at: 0 }, 90_000), 50)
  assert.equal(patienceAt({ level: 0, at: 0 }, HOUR), 100)
})

test('a pet that really is on your lap beats every other excuse', () => {
  for (const trust of [0, 60, 100]) {
    const real = chanceBossBelieves({ excuse: 'lap', onLap: true, trust })
    for (const { id } of EXCUSES)
      assert.ok(
        real > chanceBossBelieves({ excuse: id, onLap: false, trust }),
        id,
      )
  }
})

test('repeating an excuse wears it out, but never all the way', () => {
  const ask = { excuse: 'train', onLap: false } as const
  const once = chanceBossBelieves({ ...ask, excuses: ['train'] })
  assert.ok(once < chanceBossBelieves(ask))
  assert.equal(
    chanceBossBelieves({ ...ask, excuses: ['stomach'] }),
    chanceBossBelieves(ask),
  )
  const worst = Array.from({ length: 6 }, () => 'train')
  assert.ok(chanceBossBelieves({ ...ask, trust: 0, excuses: worst }) > 0)
  const lap = Array.from({ length: 6 }, () => 'lap')
  assert.ok(
    chanceBossBelieves({
      excuse: 'lap',
      onLap: true,
      trust: 0,
      excuses: lap,
    }) >= 0.7,
  )
})

test('the boss remembers only the last few excuses', () => {
  let excuses: Array<string> | undefined
  for (let i = 0; i < 20; i++) excuses = withExcuse(excuses, 'train')
  assert.equal(excuses?.length, 6)
  assert.equal(trustAfter(undefined, 1000), 100)
  assert.equal(trustAfter(5, -20), 0)
})

test('the boss calls as often as you allow, and once an hour if you never said', () => {
  const MINUTE = 60_000
  const now = 1_000 * MINUTE
  const since = (minutes: number) => ({ calledAt: now - minutes * MINUTE })
  assert.equal(bossMayCall({}, now), true)
  assert.equal(bossMayCall(since(59), now), false)
  assert.equal(bossMayCall(since(60), now), true)
  assert.equal(bossMayCall({ ...since(30), calls: 'sometimes' }, now), true)
  assert.equal(bossMayCall({ ...since(9), calls: 'often' }, now), false)
  assert.equal(bossMayCall({ calls: 'never' }, now), false)
  assert.equal(bossMayCall({ calls: 'often', offUntil: now + 1 }, now), false)
})

type Id = NonNullable<Parameters<typeof beckonedBy>[0]>['by']
const [me, you] = ['me', 'you'] as Array<Id>
const call = { by: you, at: 1_000, x: 0, z: 0, turn: 0, comes: true }
const asks = { userId: me, onLap: false, lastPicked: undefined, now: 2_000 }

test('the pet comes when you call, unless it has a reason not to', () => {
  const never = () => 0.99
  const answer = (care: Parameters<typeof answerToCall>[0], more = {}) =>
    answerToCall(care, { ...asks, ...more }, never).answer
  assert.equal(answer({}), 'comes')
  assert.equal(answer({ crossUntil: 1_500 }), 'comes')
  assert.equal(answer({ crossUntil: 2_500 }), 'cross')
  assert.equal(answer({}, { onLap: true }), 'lap')
  const held = { x: 0, z: 0, turn: 0, until: 3_000 }
  const stroke = { feels: 'likes', at: 1_500 } as const
  assert.equal(answer({ held }), 'stroked')
  assert.equal(answer({ held, stroke: { ...stroke, by: you } }), 'stroked')
  assert.equal(answer({ held, stroke: { ...stroke, by: me } }), 'comes')
})

test('when both call at once, it chooses, and stays with that', () => {
  const at = (chance: number, beckon = {}, more = {}) =>
    answerToCall(
      { beckon: { ...call, ...beckon } },
      { ...asks, ...more },
      () => chance,
    ).answer
  assert.equal(at(0.4), 'comes')
  assert.equal(at(0.6), 'partner')
  assert.equal(at(0.6, {}, { lastPicked: me }), 'comes')
  assert.equal(at(0.4, {}, { lastPicked: you }), 'partner')
  assert.equal(at(0, { chosen: true }), 'partner')
  // It is yours again, or long ago, or it did not go to them at all.
  assert.equal(at(0.99, { by: me }), 'comes')
  assert.equal(at(0.99, {}, { now: 20_000 }), 'comes')
  assert.equal(at(0.99, { comes: false }), 'comes')
})

test('it stays with whoever called for half a minute', () => {
  assert.equal(beckonedBy(call, 30_000), you)
  assert.equal(beckonedBy(call, 31_000), null)
  assert.equal(beckonedBy({ ...call, comes: false }, 1_100), null)
  assert.equal(beckonedBy(undefined, 0), null)
})
