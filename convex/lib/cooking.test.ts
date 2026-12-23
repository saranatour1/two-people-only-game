import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BURNT_MS,
  DISHES_COOKED,
  DONE_MS,
  OFF_MS,
  STIR_EVERY_MS,
  canStir,
  dishOf,
  finished,
  ideaFor,
  stageOf,
} from './cooking.ts'
import { isFood } from './kitchen.ts'

test('what is in the pan decides what it becomes', () => {
  assert.equal(dishOf(['egg']), 'fried')
  assert.equal(dishOf(['butter', 'egg', 'ham']), 'fried')
  assert.equal(dishOf(['egg', 'milk']), 'scrambled')
  assert.equal(dishOf(['egg', 'milk', 'flour', 'butter']), 'pancakes')
  assert.equal(dishOf(['potato', 'onion', 'ham']), 'potatoes')
  assert.equal(dishOf(['noodles', 'cheese', 'onion']), 'spaetzle')
  assert.equal(dishOf(['noodles', 'tomato', 'cheese']), 'pasta')
  assert.equal(dishOf(['bread', 'cheese']), 'toast')
  assert.equal(dishOf(['bread', 'egg', 'milk']), 'frenchToast')
})

test('anything else is what you make of leftovers', () => {
  assert.equal(dishOf(['flour']), 'leftovers')
  assert.equal(dishOf(['butter']), 'leftovers')
  assert.equal(dishOf(['noodles', 'milk', 'bread']), 'leftovers')
})

test('it knows what goes with what is in the pan, if you have it', () => {
  const has =
    (...foods: Array<string>) =>
    (food: string) =>
      foods.includes(food)
  assert.deepEqual(ideaFor(['noodles'], has('tomato')), {
    id: 'pasta',
    missing: ['tomato'],
  })
  assert.equal(ideaFor(['noodles'], has('egg')), null)
  assert.equal(ideaFor(['egg'], has('milk')), null)
  assert.equal(
    ideaFor(['noodles', 'bread'], () => true),
    null,
  )
  assert.equal(ideaFor([], has('bread', 'cheese'))?.id, 'toast')
  assert.equal(ideaFor([], has()), null)
})

test('every recipe can be cooked with what there is, and is reached', () => {
  for (const [id, { needs }] of Object.entries(DISHES_COOKED)) {
    if (id === 'leftovers') continue
    for (const food of needs) assert.ok(isFood(food), food)
    assert.equal(dishOf(needs), id)
  }
})

test('it cooks, is done, burns, and the stove goes off by itself', () => {
  const pan = { in: ['egg'], hotAt: 1_000 }
  assert.equal(stageOf({ in: ['egg'] }, 5), 'cold')
  assert.equal(stageOf(pan, 1_000), 'cooking')
  assert.equal(stageOf(pan, 1_000 + DONE_MS), 'done')
  assert.equal(stageOf(pan, 1_000 + BURNT_MS), 'burnt')
  assert.equal(stageOf(pan, 1_000 + OFF_MS), 'out')
})

test('it turns out as well as you looked after it', () => {
  const pan = { in: ['egg'], hotAt: 1_000 }
  assert.equal(finished(pan, 1_000 + DONE_MS - 1).how, 'raw')
  assert.equal(finished(pan, 1_000 + DONE_MS).how, 'good')
  assert.equal(finished({ ...pan, stirs: 2 }, 1_000 + DONE_MS).how, 'perfect')
  assert.equal(finished({ ...pan, stirs: 9 }, 1_000 + BURNT_MS).how, 'burnt')
  assert.equal(finished(pan, 1_000 + OFF_MS * 3).how, 'burnt')
})

test('stirring counts once in a while', () => {
  const pan = { in: ['egg'], hotAt: 1_000 }
  assert.equal(canStir(pan, 1_000 + STIR_EVERY_MS - 1), false)
  assert.equal(canStir(pan, 1_000 + STIR_EVERY_MS), true)
  const stirred = { ...pan, stirs: 1, stirredAt: 9_000 }
  assert.equal(canStir(stirred, 9_000 + STIR_EVERY_MS - 1), false)
  assert.equal(canStir(stirred, 1_000 + DONE_MS), false)
})
