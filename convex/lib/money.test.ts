import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  EXCUSES,
  DAY_OFF_AFTER_OWN_CALL_MS,
  OWN_SICK_PAY,
  SICK_PAY_SHARE,
  chanceBossBelieves,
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
import { withTasteForNewFoods, rollTastes } from './tastes.ts'

/** Whether two people can feed a pet with what they earn, and nothing is free money. */

const MINUTE = 60_000
const even = (count: number) =>
  Array.from({ length: count }, (_, index) => (index + 0.5) / count)
/** Every love there can be, with what it puts up with rolled in many ways. */
const PETS = even(2).flatMap((safe) =>
  even(FOODS.length).flatMap((loved) =>
    even(9).flatMap((one) =>
      even(8).flatMap((other) =>
        even(TOYS.length).map((toy) => {
          const queue = [safe, loved, one, other]
          return rollTastes(() => queue.shift() ?? toy)
        }),
      ),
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
    assert.equal(okayFoods.length, 3)
    assert.ok(FOODS.length - 4 > 4)
  }
})

test('any food and any toy can be the one, and each as likely', () => {
  const share = (is: (pet: (typeof PETS)[number]) => boolean) =>
    PETS.filter(is).length / PETS.length
  for (const { id } of FOODS)
    assert.equal(
      share(({ lovedFood }) => lovedFood === id),
      1 / FOODS.length,
    )
  for (const { id } of TOYS)
    assert.equal(
      share(({ lovedToy }) => lovedToy === id),
      1 / TOYS.length,
    )
})

test('a pet from before there was more to buy likes some of that too', () => {
  const FIRST = ['kibble', 'tuna', 'stew', 'pate', 'raw', 'vet']
  for (const okayFoods of [['kibble'], ['tuna', 'raw']])
    for (const roll of even(20)) {
      const before = { lovedFood: 'pate', okayFoods, lovedToy: 'tree' }
      const after = withTasteForNewFoods(before, () => roll)
      assert.equal(after.lovedFood, 'pate')
      assert.deepEqual(after.okayFoods.slice(0, okayFoods.length), okayFoods)
      const added = after.okayFoods.slice(okayFoods.length)
      assert.equal(new Set(after.okayFoods).size, 3)
      assert.ok(added.every((id) => !FIRST.includes(id)))
      // It makes up its mind once.
      assert.equal(
        withTasteForNewFoods(after, () => 0),
        after,
      )
    }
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
      const chance = chanceBossBelieves({ excuse: id, onLap, trust: 100 })
      for (const { pay } of [flyers, cafe])
        assert.ok(chance * pay * SICK_PAY_SHARE < pay / 2, id)
    }
  const slowest = Math.min(...SHIFTS.map((job) => job.pay / job.durationMs))
  assert.ok(OWN_SICK_PAY / DAY_OFF_AFTER_OWN_CALL_MS < slowest)
})
