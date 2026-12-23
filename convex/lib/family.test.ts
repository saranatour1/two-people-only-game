import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CHAT,
  HINTS,
  MAX_JOY,
  PRANKS,
  SULKS,
  TAKE_HOME,
  WISHES,
  ageOf,
  joyNow,
  newChild,
  nextWish,
  prankFor,
  takeHome,
  taxClassOf,
  tended,
} from './family.ts'
import type { Family } from './family.ts'
import { SHIFTS } from './catalog.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const [anna, ben] = ['anna', 'ben'] as Array<never>
const child = newChild({ name: 'Kim', color: 'mint' }, 0, () => 0)
const married: Family['married'] = { why: 'tax', at: 0 }

test('nobody earns less than before by being single', () => {
  for (const { pay } of SHIFTS) assert.equal(takeHome(pay, 'I'), pay)
})

test('marriage changes the tax class, and moving out changes it back', () => {
  assert.equal(taxClassOf(undefined, anna, 2), 'I')
  assert.equal(taxClassOf({ married }, anna, 2), 'IV')
  assert.equal(taxClassOf({ married }, anna, 1), 'I')
  const three = { married: { ...married, top: anna } }
  assert.equal(taxClassOf(three, anna, 2), 'III')
  assert.equal(taxClassOf(three, ben, 2), 'V')
})

test('class II is for whoever raises a child alone', () => {
  assert.equal(taxClassOf({ child }, anna, 1), 'II')
  assert.equal(taxClassOf({ child }, anna, 2), 'I')
})

test('III and V only pay off for unequal earners', () => {
  const { III, IV, V } = TAKE_HOME
  assert.ok(III + V < IV * 2)
  assert.ok(420 * III + 90 * V > (420 + 90) * IV)
})

test('children grow up', () => {
  assert.equal(ageOf(0, DAY), 'small')
  assert.equal(ageOf(0, 3 * DAY), 'school')
  assert.equal(ageOf(0, 30 * DAY), 'teen')
})

test('joy falls slowly, and never below nothing', () => {
  assert.ok(joyNow(child, HOUR) < child.joy.level)
  assert.equal(joyNow(child, 90 * DAY), 0)
})

test('a wish is granted once, and only by guessing right', () => {
  const now = child.wish.from
  const { kind } = child.wish
  const other = WISHES.find((wish) => wish !== kind)!
  assert.equal(tended(child, kind, now - 1, () => 0).came, 'nothing')
  const wrong = tended(child, other, now, () => 0)
  assert.equal(wrong.came, 'wrong')
  assert.equal(wrong.child.wish.kind, kind)
  assert.ok(joyNow(wrong.child, now) < joyNow(child, now))
  const right = tended(child, kind, now, () => 0)
  assert.equal(right.came, 'granted')
  assert.equal(right.child.granted, 1)
  assert.ok(joyNow(right.child, now) > joyNow(child, now))
  assert.equal(tended(right.child, kind, now, () => 0).came, 'nothing')
})

test('joy has a top', () => {
  const happy = { ...child, joy: { level: MAX_JOY, at: 0 } }
  const { child: after } = tended(
    happy,
    child.wish.kind,
    child.wish.from,
    () => 0,
  )
  assert.equal(after.joy.level, MAX_JOY)
})

test('it never wants the same thing twice in a row', () => {
  for (const last of WISHES)
    for (const random of [0, 0.4, 0.999])
      assert.notEqual(nextWish(last, 0, () => random).kind, last)
})

test('every age has something to say about every wish', () => {
  for (const age of ['small', 'school', 'teen'] as const) {
    assert.ok(CHAT[age].length > 0)
    for (const wish of WISHES) assert.ok(HINTS[wish][age].length > 0)
  }
})

test('a happy child costs nothing, an unhappy one earns nothing', () => {
  for (let random = 0; random < 1; random += 0.05) {
    assert.ok(prankFor(SULKS + 1, random).money >= 0)
    assert.ok(prankFor(0, random).money <= 0)
  }
  assert.ok(PRANKS.length > 4)
})
