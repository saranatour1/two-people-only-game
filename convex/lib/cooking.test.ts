import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BURNT_MS,
  COOKBOOK,
  DISHES_COOKED,
  DONE_MS,
  LESSONS,
  OFF_MS,
  PET_DISHES,
  STIR_MS,
  belongs,
  canStir,
  dishOf,
  finished,
  ideaFor,
  isForPet,
  isRecipe,
  petVerdict,
  stageOf,
  taughtBy,
} from './cooking.ts'
import { isFood } from './kitchen.ts'
import { tipFor, whyNot } from './recipes.ts'

test('a dish is what its recipe says, in any order', () => {
  assert.equal(dishOf(['butter', 'egg']), 'fried')
  assert.equal(dishOf(['egg', 'milk']), 'scrambled')
  assert.equal(dishOf(['flour', 'egg', 'milk']), 'pancakes')
  assert.equal(dishOf(['ham', 'potato', 'onion']), 'potatoes')
  assert.equal(dishOf(['potato']), 'boiled')
  assert.equal(dishOf(['butter', 'potato']), 'roast')
  assert.equal(dishOf(['potato', 'milk', 'butter']), 'mash')
})

test('nothing else makes a dish', () => {
  for (const foods of [
    [],
    ['egg'],
    ['egg', 'egg'],
    ['egg', 'butter', 'ham'],
    ['egg', 'tomato'],
    ['noodles', 'tomato', 'onion', 'cheese'],
  ])
    assert.equal(isRecipe(foods), false, foods.join())
})

test('only food that a recipe has goes in together', () => {
  assert.equal(belongs(['egg']), true)
  assert.equal(belongs(['egg', 'milk']), true)
  assert.equal(belongs(['egg', 'egg']), false)
  assert.equal(belongs(['egg', 'tomato'], []), false)
  assert.equal(belongs(['noodles', 'tomato', 'cheese']), false)
})

const has =
  (...foods: Array<string>) =>
  (food: string) =>
    foods.includes(food)

test('it knows what is next, first of what you have at home', () => {
  assert.deepEqual(ideaFor(['noodles'], has('tomato', 'onion')), {
    id: 'pasta',
    missing: ['tomato', 'onion'],
    toBuy: [],
  })
  assert.deepEqual(ideaFor(['noodles'], has()), {
    id: 'noodles',
    missing: ['butter'],
    toBuy: ['butter'],
  })
  assert.equal(ideaFor([], has('bread', 'cheese'))?.id, 'toast')
  assert.equal(ideaFor(['egg', 'milk'], has())?.id, 'pancakes')
  assert.equal(ideaFor(['egg', 'butter'], has()), null)
})

test('it says kindly why something stays out', () => {
  const none = { egg: 0, milk: 0, butter: 0, bread: 0, flour: 0 }
  assert.equal(whyNot({}, [], 'ham'), null)
  assert.equal(whyNot({}, ['egg'], 'milk'), null)
  assert.equal(whyNot({}, ['egg'], 'egg'), 'There is egg in it already.')
  assert.equal(
    whyNot({}, ['bread'], 'potato'),
    'No recipe has potatoes with bread. Add cheese for Käsetoast.',
  )
  assert.equal(
    tipFor({}, ['egg', 'milk']),
    'That makes Rührei. Or add flour for Pfannkuchen.',
  )
  assert.equal(tipFor({ stock: none }, ['egg', 'milk']), 'That makes Rührei.')
  assert.equal(
    tipFor({ stock: none }, ['egg']),
    'The supermarket has butter for Spiegelei.',
  )
  assert.equal(
    tipFor({}, ['noodles', 'milk']),
    'Catch a salmon in the Böhme for Lachsnudeln.',
  )
  assert.equal(
    tipFor({ stock: { fish: 1, ...none, potato: 0 } }, ['fish', 'egg']),
    'The supermarket has flour for Backfisch.',
  )
  assert.equal(
    tipFor({ stock: { ...none, noodles: 0 } }, ['milk', 'noodles']),
    'Catch a salmon in the Böhme for Lachsnudeln.',
  )
  assert.equal(
    tipFor({}, ['egg', 'ham']),
    'No recipe has all of that. Take it out again.',
  )
})

test('potatoes are a dinner by themselves, from the first evening', () => {
  assert.equal(
    tipFor({}, ['potato']),
    'That makes Salzkartoffeln. Or add butter for Röstkartoffeln.',
  )
  assert.equal(
    tipFor({}, ['potato', 'butter']),
    'That makes Röstkartoffeln. Or add milk for Kartoffelpüree.',
  )
})

test('a dish that nobody has taught you stays out of the pan', () => {
  assert.equal(
    whyNot({}, ['egg'], 'tomato'),
    'You have no recipe with egg and tomato yet. The cookbook knows how to get one.',
  )
  assert.equal(whyNot({ learned: ['menemen'] }, ['egg'], 'tomato'), null)
  assert.equal(ideaFor(['egg'], has('tomato', 'onion'))?.id, 'fried')
  assert.equal(
    ideaFor(['egg'], has('tomato', 'onion'), ['menemen'])?.id,
    'menemen',
  )
})

test('everything that teaches a recipe teaches one, and no two are alike', () => {
  for (const lesson of Object.keys(LESSONS)) assert.ok(taughtBy(lesson), lesson)
  const all = COOKBOOK.map(({ needs }) => [...needs].sort().join())
  assert.equal(new Set(all).size, all.length)
  // Whoever cooks for it can cook that.
  for (const { after } of COOKBOOK) {
    const before = COOKBOOK.find(({ id }) => id === after)
    if (before) assert.equal(before.after, undefined)
  }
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
  assert.equal(finished({ ...pan, stirs: 2 }, 1_000 + DONE_MS).how, 'good')
  assert.equal(finished({ ...pan, stirs: 3 }, 1_000 + DONE_MS).how, 'perfect')
  assert.equal(finished({ ...pan, stirs: 9 }, 1_000 + BURNT_MS).how, 'burnt')
  assert.equal(finished(pan, 1_000 + OFF_MS * 3).how, 'burnt')
})

test('a pet gets what was cooked for it, and is not easily fooled', () => {
  assert.equal(PET_DISHES.length, 3)
  const loved = PET_DISHES.filter((dish) => {
    assert.equal(petVerdict('flat', { dish, how: 'burnt' }), 'refused')
    assert.equal(petVerdict('flat', { dish, how: 'raw' }), 'refused')
    assert.equal(petVerdict('flat', { dish, how: 'perfect' }), 'loved')
    return petVerdict('flat', { dish, how: 'good' }) === 'loved'
  })
  assert.equal(loved.length, 1)
  assert.equal(isForPet('salmon'), false)
})

test('stirring counts once around the pan, and only while it cooks', () => {
  const pan = { in: ['egg'], hotAt: 1_000 }
  assert.equal(canStir(pan, 1_000 + STIR_MS / 2), false)
  assert.equal(canStir(pan, 1_000 + STIR_MS), true)
  const stirred = { ...pan, stirs: 1, stirredAt: 9_000 }
  assert.equal(canStir(stirred, 9_000 + STIR_MS / 2), false)
  assert.equal(canStir(stirred, 9_000 + STIR_MS), true)
  assert.equal(canStir(stirred, 1_000 + DONE_MS), false)
})
