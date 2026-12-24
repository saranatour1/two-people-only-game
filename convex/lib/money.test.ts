import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  EXCUSES,
  OWN_CALL_MS,
  OWN_SICK_PAY,
  SICK_SHARE,
  believes,
} from './care.ts'
import {
  FOODS,
  FULL_LEVEL,
  MEALS,
  NEED_ALARM_LEVEL,
  SHIFTS,
  STARTING_NEEDS,
  STARTING_WALLET,
  TOYS,
  findItem,
  msUntilAlarm,
  needLevel,
} from './catalog.ts'
import { GAME_DAY } from './clock.ts'
import { OPEN_SHIFTS } from './parked.ts'
import { rollTastes } from './tastes.ts'

/** Whether two people can feed a pet with what they earn, and nothing is free money. */

const MINUTE = 60_000
/** Every pet there can be: each roll in turn is low, in the middle or high. */
const rolls = Array.from({ length: 12 }, (_, index) => (index + 0.5) / 12)
const PETS = rolls.flatMap((safe) =>
  rolls.flatMap((loved) =>
    rolls.flatMap((other) =>
      rolls.map((toy) => {
        const queue = [safe, loved, other, toy]
        return rollTastes(() => queue.shift()!)
      }),
    ),
  ),
)
const priceOf = (id: string) => findItem(id)!.price
const cheapest = ({ lovedFood, okayFoods }: (typeof PETS)[number]) =>
  Math.min(...[lovedFood, ...okayFoods].map(priceOf))
const flyers = OPEN_SHIFTS.find(({ id }) => id === 'flyers')!
const cafe = OPEN_SHIFTS.find(({ id }) => id === 'cafe')!

test('every pet loves one food and one toy, and refuses most of the rest', () => {
  for (const { lovedFood, okayFoods, lovedToy } of PETS) {
    assert.ok(FOODS.some(({ id }) => id === lovedFood))
    assert.ok(TOYS.some(({ id }) => id === lovedToy))
    assert.ok(!okayFoods.includes(lovedFood))
    assert.equal(new Set(okayFoods).size, okayFoods.length)
    const eats = 1 + okayFoods.length
    assert.ok(eats >= 2 && FOODS.length - eats >= 3)
  }
})

test('any food and any toy can be the one, and each as likely', () => {
  const share = (is: (pet: (typeof PETS)[number]) => boolean) =>
    PETS.filter(is).length / PETS.length
  for (const { id } of FOODS)
    assert.equal(share(({ lovedFood }) => lovedFood === id).toFixed(3), '0.167')
  for (const { id } of TOYS)
    assert.equal(share(({ lovedToy }) => lovedToy === id).toFixed(3), '0.250')
})

test('there is always something cheap that it eats', () => {
  const dearest = Math.max(...PETS.map(cheapest))
  assert.ok(dearest <= flyers.pay, 'one round of flyers buys a meal')
  // Even if the first one that they try is the wrong one.
  const [first, second] = FOODS.map(({ price }) => price).sort((a, b) => a - b)
  assert.ok(first + second <= STARTING_WALLET)
})

test('one short job feeds it for longer than the job takes', () => {
  const hungry = { level: NEED_ALARM_LEVEL, at: 0 }
  const fed = { level: needLevel('food', hungry, 0) + MEALS.ate, at: 0 }
  assert.ok(msUntilAlarm('food', fed)! > 5 * flyers.durationMs)
  // Nor do they spend the evening running to the bowl.
  assert.equal(msUntilAlarm('food', fed), 25 * MINUTE)
  // Whatever it loves, even the dearest, takes no more than one café shift.
  assert.ok(Math.max(...FOODS.map(({ price }) => price)) <= cafe.pay)
})

test('a new pet is not starving yet, and gets hungry the same day', () => {
  const soon = msUntilAlarm('food', { level: STARTING_NEEDS.food, at: 0 })!
  assert.ok(soon > 5 * MINUTE, String(soon))
  const late = msUntilAlarm('food', { level: 100, at: 0 })!
  assert.ok(late < GAME_DAY)
  // Nobody can fill it up once and be done with it.
  assert.ok(MEALS.loved < FULL_LEVEL - NEED_ALARM_LEVEL)
  assert.ok(MEALS.loved > MEALS.ate)
})

test('a longer job pays more, but none pays far more by the minute', () => {
  const rates = SHIFTS.map(({ pay, durationMs }) => pay / durationMs)
  SHIFTS.forEach(({ id, pay, durationMs }, index) => {
    const before = SHIFTS[index - 1]
    if (!before) return
    assert.ok(durationMs > before.durationMs && pay > before.pay, id)
  })
  assert.ok(Math.max(...rates) < 2.5 * Math.min(...rates))
})

test('calling in sick never pays better than going to work', () => {
  for (const { id } of EXCUSES)
    for (const onLap of [true, false]) {
      const chance = believes({ excuse: id, onLap, trust: 100 })
      for (const { pay } of [flyers, cafe])
        assert.ok(chance * pay * SICK_SHARE < pay / 2, id)
    }
  const slowest = Math.min(...SHIFTS.map((job) => job.pay / job.durationMs))
  assert.ok(OWN_SICK_PAY / OWN_CALL_MS < slowest)
})
