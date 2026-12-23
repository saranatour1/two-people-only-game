import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CALM,
  GRUDGES,
  MAX_ANGER,
  RELIEF_EVERY_MS,
  angerNow,
  armsOpen,
  eased,
  grudgeTitle,
  hugStands,
  isSilent,
  relieved,
  withGrudge,
} from './anger.ts'
import type { GrudgeKind, Mood } from './anger.ts'

const MINUTE = 60_000
const grudge = (kind: GrudgeKind, at = 0) => ({ id: `${kind}${at}`, kind, at })

test('grudges add up, but nobody gets angrier than angry', () => {
  let mood = withGrudge(CALM, grudge('food'))
  assert.equal(mood.level, GRUDGES.food)
  for (let index = 0; index < 20; index++)
    mood = withGrudge(mood, grudge('woke', index))
  assert.equal(mood.level, MAX_ANGER)
  assert.equal(mood.grudges.length, 8)
  assert.equal(mood.grudges.at(-1)?.at, 19)
})

test('anger cools down by itself and stops at nothing', () => {
  const mood = withGrudge(CALM, grudge('nothing'))
  assert.equal(angerNow(mood, 10 * MINUTE), 20)
  assert.equal(angerNow(mood, 500 * MINUTE), 0)
  // The story can still be told afterwards.
  assert.equal(mood.grudges.length, 1)
})

test('acting out helps now and then, and never settles it', () => {
  const angry = withGrudge(CALM, grudge('nothing'))
  const once = relieved(angry, 0)
  assert.ok(once.level < angry.level)
  assert.equal(relieved(once, 1_000), once)
  // However often: the rest takes time, or the two of them.
  let mood: Mood = once
  for (let index = 1; index < 5; index++)
    mood = relieved(mood, index * RELIEF_EVERY_MS)
  assert.ok(mood.level > 0)
})

test('making up all the way forgets what it was about', () => {
  const mood: Mood = { ...withGrudge(CALM, grudge('slam')), silent: true }
  assert.equal(eased(mood, 3, 0).grudges.length, 1)
  assert.deepEqual(eased(mood, 40, 5), { ...CALM, at: 5 })
})

test('the silent treatment ends with the anger', () => {
  const mood: Mood = { ...withGrudge(CALM, grudge('slam')), silent: true }
  assert.ok(isSilent(mood, 0))
  assert.ok(!isSilent(mood, 30 * MINUTE))
  // A new grudge does not bring an old silence back.
  assert.ok(!withGrudge(mood, grudge('slam', 30 * MINUTE)).silent)
})

test('two people who hug face each other, close by', () => {
  for (const comes of [
    { x: 3, z: 1 },
    { x: 1, z: 1 },
    { x: 0, z: -1 },
  ]) {
    const stands = hugStands({ x: 1, z: 1 }, comes)
    const far = Math.hypot(
      stands.comes.x - stands.offers.x,
      stands.comes.z - stands.offers.z,
    )
    assert.ok(far > 0.25 && far < 0.4)
    const apart = Math.abs(stands.offers.turn - stands.comes.turn)
    assert.ok(Math.abs(apart - Math.PI) < 0.001)
  }
})

test('open arms count until they are lowered', () => {
  const offer = { at: 0 }
  assert.ok(armsOpen(offer, 'arms', 10_000))
  // Yours came last, and theirs are still open: that is a hug, not a wait.
  assert.ok(armsOpen(undefined, 'arms', 10_000))
  // They walked off, or looked at their phone.
  assert.ok(!armsOpen(offer, undefined, 10_000))
  assert.ok(!armsOpen(offer, 'phone', 10_000))
  // The pose takes a moment to arrive, so two offers at once are a hug.
  assert.ok(armsOpen(offer, undefined, 500))
  assert.ok(!armsOpen(undefined, undefined, 0))
})

test('whoever did it hears it as their own doing', () => {
  const spent = { ...grudge('spent'), itemId: 'castle' }
  assert.match(grudgeTitle(spent, 'cat'), /^Spent €160 on the /)
  assert.match(grudgeTitle(spent, 'cat', 'culprit'), /^You spent €160 on the /)
  assert.equal(
    grudgeTitle(grudge('woke'), 'cat', 'culprit'),
    'You woke them up.',
  )
})

test('every grudge has a title', () => {
  for (const kind of Object.keys(GRUDGES) as Array<GrudgeKind>)
    assert.ok(
      grudgeTitle({ ...grudge(kind), itemId: 'castle' }, 'dog').length > 5,
    )
})
