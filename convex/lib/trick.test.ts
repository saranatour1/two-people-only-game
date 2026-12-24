import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GenericId } from 'convex/values'
import {
  LIFTS_PER_LESSON,
  NEW,
  RESTS_AFTER_LESSON_MS,
  chanceItGivesPaw,
  knowsIt,
  lessonAt,
  lessonEnds,
  liftAt,
  liftNow,
  afterPraise,
  isTiredOfLearning,
  shareTaughtBy,
  withLesson,
  trickWithout,
} from './trick.ts'
import type { Trick } from './trick.ts'

const ANNA = 'anna' as GenericId<'users'>
const BEN = 'ben' as GenericId<'users'>
const NOW = 1_000_000
const STAYS = 8_000

const middle = (lift: number, species: 'cat' | 'dog') => {
  const { from, until } = liftAt(NOW, lift, species)
  return (from + until) / 2
}

/** Everything somebody can teach in one lesson. */
function wholeLesson(trick: Trick, species: 'cat' | 'dog') {
  let now = withLesson(trick, ANNA, NOW, STAYS)
  for (let lift = 0; lift < LIFTS_PER_LESSON && !knowsIt(now); lift++)
    now = afterPraise(now, middle(lift, species), species)!.trick
  return now
}

test('the paw goes up one lift after the other, with time in between', () => {
  for (const species of ['cat', 'dog'] as const) {
    for (let lift = 1; lift < LIFTS_PER_LESSON; lift++) {
      const before = liftAt(NOW, lift - 1, species)
      const { from, until } = liftAt(NOW, lift, species)
      assert.ok(from - before.until >= 1_500)
      assert.ok(until > from)
      assert.equal(liftNow(NOW, (before.until + from) / 2, species), null)
      assert.equal(liftNow(NOW, middle(lift, species), species), lift)
    }
    assert.ok(
      lessonEnds(NOW, species) >
        liftAt(NOW, LIFTS_PER_LESSON - 1, species).until,
    )
  }
})

test('praise counts while the paw is up, and once', () => {
  const lesson = withLesson(NEW, ANNA, NOW, STAYS)
  const first = afterPraise(lesson, middle(0, 'dog'), 'dog')!
  assert.ok(first.right)
  assert.ok(first.trick.knows > 0)
  assert.equal(first.trick.by[ANNA], first.trick.knows)
  assert.equal(afterPraise(first.trick, middle(0, 'dog') + 50, 'dog'), null)
  assert.ok(afterPraise(first.trick, middle(1, 'dog'), 'dog')!.right)
})

test('praise at the wrong moment undoes a little, but never below nothing', () => {
  const lesson = withLesson({ ...NEW, knows: 50 }, ANNA, NOW, STAYS)
  const wrong = afterPraise(lesson, NOW + 100, 'cat')!
  assert.ok(!wrong.right)
  assert.ok(wrong.trick.knows < 50)
  assert.equal(
    afterPraise(withLesson(NEW, ANNA, NOW, STAYS), NOW, 'cat')!.trick.knows,
    0,
  )
})

test('no pet learns it in one lesson, and a cat takes longer', () => {
  const lessons = (species: 'cat' | 'dog') => {
    let trick = NEW
    let count = 0
    for (; !knowsIt(trick); count++)
      trick = wholeLesson({ ...trick, lesson: undefined }, species)
    return count
  }
  assert.ok(lessons('dog') > 1)
  assert.ok(lessons('cat') > lessons('dog'))
})

test('going on keeps the lesson, and the other one starts a new one', () => {
  const lesson = withLesson(NEW, ANNA, NOW, STAYS)
  assert.equal(withLesson(lesson, ANNA, NOW + 5_000, STAYS).lesson?.since, NOW)
  assert.equal(
    withLesson(lesson, BEN, NOW + 5_000, STAYS).lesson?.since,
    NOW + 5_000,
  )
  assert.equal(lessonAt(lesson, NOW + STAYS + 1), null)
})

test('it needs a break after it has learned something', () => {
  assert.ok(!isTiredOfLearning(NEW, NOW))
  assert.ok(isTiredOfLearning({ ...NEW, taughtAt: NOW }, NOW + 1))
  assert.ok(
    !isTiredOfLearning({ ...NEW, taughtAt: NOW }, NOW + RESTS_AFTER_LESSON_MS),
  )
})

test('whoever taught it gets the paw more often, but nobody always', () => {
  const trick = { knows: 100, by: { [ANNA]: 80, [BEN]: 20 } }
  for (const species of ['cat', 'dog'] as const) {
    const chance = (userId: typeof ANNA, more: Partial<Trick> = {}) =>
      chanceItGivesPaw(
        { ...trick, ...more },
        { userId, species, affection: 100 },
      )
    assert.ok(chance(ANNA) > chance(BEN))
    assert.ok(chance(ANNA) < 1)
    assert.ok(chance(BEN) > 0)
    // It has just done it for her.
    const show = { by: ANNA, at: NOW, gives: true }
    assert.ok(chance(ANNA, { show }) < chance(ANNA))
    assert.equal(chance(BEN, { show }), chance(BEN))
  }
})

test('it knows the trick when its teacher has moved out', () => {
  const left = trickWithout({ knows: 100, by: { [ANNA]: 80, [BEN]: 20 } }, ANNA)
  assert.ok(knowsIt(left))
  assert.equal(shareTaughtBy(left, BEN), 1)
  assert.equal(shareTaughtBy(trickWithout(left, BEN), ANNA), 0.5)
})
