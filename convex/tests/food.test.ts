import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_HOUR } from '../lib/clock.ts'
import {
  FOOD_LOSS_PER_HOUR,
  MAX_FOOD,
  STARTING_FOOD,
  foodAfter,
  foodLevel,
} from '../lib/food.ts'

test('food drops with every hour in the game and stops at 0', () => {
  const food = { level: 50, at: 1_000 }
  assert.equal(foodLevel(food, null, 1_000), 50)
  assert.equal(
    foodLevel(food, null, 1_000 + 2 * GAME_HOUR),
    50 - 2 * FOOD_LOSS_PER_HOUR,
  )
  assert.equal(foodLevel(food, null, 1_000 + 100 * GAME_HOUR), 0)
  assert.equal(foodLevel(food, null, 0), 50)
})

test('nobody gets hungry in their sleep', () => {
  const food = { level: 50, at: 0 }
  assert.equal(
    foodLevel(food, GAME_HOUR, 20 * GAME_HOUR),
    50 - FOOD_LOSS_PER_HOUR,
  )
})

test('somebody without a food level yet has the starting one', () => {
  assert.equal(foodLevel(undefined, null, 5), STARTING_FOOD)
})

test('eating fills up to the top', () => {
  assert.equal(foodAfter(20, 50), 70)
  assert.equal(foodAfter(80, 50), MAX_FOOD)
})
