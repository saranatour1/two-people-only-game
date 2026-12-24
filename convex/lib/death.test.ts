import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_HOUR } from './clock.ts'
import {
  AMBULANCE_ARRIVES_MS,
  COIN,
  NURSE_EVERY_MS,
  SALAD_HURTS,
  TRAIN_ARRIVES_MS,
  TRAIN_EVERY_MS,
  LOOKS_ILL_BELOW,
  canNurse,
  doorHurts,
  hospitalBill,
  hurtWithoutKilling,
  illness,
  tooLateAt,
  nearCoin,
  obituaryText,
  saladKills,
  saladStage,
  saladWarned,
  scratchKills,
  scratchWarned,
  railwayLight,
  sinkingFrom,
  sleeplessStage,
  tiredness,
  trainKills,
} from './death.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const NOW = 1_000_000

test('the hospital asks once a day and always leaves enough for food', () => {
  const now = 100 * GAME_HOUR
  const bill = (wallet: number, patients = 2, billedAt?: number) =>
    hospitalBill({ wallet, patients, billedAt, now })
  assert.equal(bill(100), 20)
  assert.equal(bill(100, 1), 10)
  assert.equal(bill(15), 8)
  assert.equal(bill(7), 0)
  assert.equal(bill(0), 0)
  assert.equal(bill(100, 2, now - 23 * GAME_HOUR), 0)
  assert.equal(bill(100, 2, now - 24 * GAME_HOUR), 20)
})

test('potato salad gets older, and the next bowl takes a while', () => {
  assert.equal(saladStage(1_000, 0), 'none')
  assert.equal(saladStage(0, 0), 'fresh')
  assert.equal(saladStage(0, 20 * MINUTE), 'smelly')
  assert.equal(saladStage(0, 90 * MINUTE), 'alive')
})

test('a smelly bowl only kills someone who is already weak', () => {
  assert.equal(saladKills('fresh', 1), false)
  assert.equal(saladKills('smelly', 100), false)
  assert.equal(saladKills('smelly', SALAD_HURTS), true)
  assert.equal(saladKills('alive', 100), true)
  assert.equal(saladKills('none', 1), false)
})

test('the light is red before the train comes, and green for longer', () => {
  assert.deepEqual(railwayLight(TRAIN_EVERY_MS * 7), { red: true, since: 0 })
  assert.equal(railwayLight(TRAIN_ARRIVES_MS).red, true)
  assert.equal(railwayLight(TRAIN_EVERY_MS - 1).red, false)
  const red = Array.from({ length: 45 }, (_, s) =>
    railwayLight(s * 1_000),
  ).filter((one) => one.red)
  assert.ok(red.length < 45 / 2)
})

test('the train only kills someone who was warned a moment ago', () => {
  assert.equal(trainKills(undefined, HOUR), false)
  assert.equal(trainKills(HOUR - MINUTE, HOUR), true)
  assert.equal(trainKills(0, HOUR), false)
})

test('nobody dies before they could read the warning', () => {
  assert.equal(trainKills(HOUR - 1_000, HOUR), false)
  assert.equal(saladWarned(HOUR - 1_000, 0, HOUR), false)
  assert.equal(saladWarned(HOUR - 3_000, 0, HOUR), true)
  // About the bowl before this one.
  assert.equal(saladWarned(1, MINUTE, HOUR), false)
  assert.equal(saladWarned(undefined, 0, HOUR), false)
})

test('a door is a warning, so it never takes the last bit of health', () => {
  assert.equal(doorHurts(100), 20)
  assert.equal(doorHurts(20), 19)
  assert.equal(doorHurts(1), 0)
})

test('a scratch only kills someone who was scratched a moment ago', () => {
  const claws = { health: 100, hurts: 30, kills: 0.5 }
  const kills = (
    warnedAt: number | undefined,
    more: Partial<typeof claws> = {},
    luck = 0,
  ) => scratchKills(warnedAt, { ...claws, ...more }, HOUR, () => luck)
  // The first one never does, however weak they are.
  assert.equal(kills(undefined, { health: 1 }), false)
  assert.equal(kills(HOUR - 1_000, { health: 1 }), false)
  assert.equal(kills(HOUR - 11 * MINUTE, { health: 1 }), false)
  assert.equal(scratchWarned(HOUR - 11 * MINUTE, HOUR), false)
  // After that it depends on their health, and on luck.
  assert.equal(kills(HOUR - MINUTE), true)
  assert.equal(kills(HOUR - MINUTE, {}, 0.9), false)
  assert.equal(kills(HOUR - MINUTE, { health: 30 }, 0.9), true)
})

test('a scratch that is a warning leaves some health', () => {
  assert.equal(hurtWithoutKilling(30, 100), 30)
  assert.equal(hurtWithoutKilling(30, 12), 11)
  assert.equal(hurtWithoutKilling(30, 1), 0)
})

test('no sleep warns twice, and sleeping starts it over', () => {
  assert.equal(sleeplessStage(undefined, 0), 1)
  assert.equal(sleeplessStage({ stage: 1, at: 10 }, 5), 2)
  assert.equal(sleeplessStage({ stage: 2, at: 10 }, 5), 'dead')
  assert.equal(sleeplessStage({ stage: 2, at: 10 }, 11), 1)
})

test('the coin is only in reach from beside it', () => {
  assert.equal(nearCoin(COIN), true)
  assert.equal(nearCoin({ x: COIN.x + 8, z: COIN.z }), false)
})

test('the diary mentions a partner only if there is one', () => {
  assert.match(obituaryText('train', 'Anna', 'Ben'), /Ben died too/)
  assert.doesNotMatch(obituaryText('train', 'Anna', null), /died too/)
  assert.match(
    obituaryText('scratch', 'Anna', 'Ben'),
    /Anna.*bath.*Ben died too/,
  )
})

test('nobody hits the floor without time to feel it, or dies there at once', () => {
  for (const cause of ['salad', 'sleepless', 'scratch', 'worn'] as const) {
    const { at, downAt, until } = sinkingFrom(cause, 'one', NOW)
    assert.equal(at, NOW)
    assert.ok(downAt - at >= 10_000, cause)
    assert.ok(until > downAt, cause)
  }
})

test('an ambulance is faster than dying, even for someone alone', () => {
  assert.ok(tooLateAt(NOW, false) - NOW > AMBULANCE_ARRIVES_MS)
  assert.ok(tooLateAt(NOW, true) > tooLateAt(NOW, false))
})

test('it shows more and more how ill somebody is', () => {
  const well = { health: 100, tired: 0 }
  assert.equal(illness(well, NOW), 0)
  const sinking = sinkingFrom('salad', 'one', NOW)
  const steps = [
    illness({ ...well, health: 45 }, NOW),
    illness({ ...well, health: 10 }, NOW),
    illness({ ...well, health: 10, sinking }, NOW + 5_000),
    illness({ ...well, health: 10, sinking }, sinking.downAt),
  ]
  assert.ok(steps[0] > 0)
  for (const [index, step] of steps.slice(1).entries())
    assert.ok(step > steps[index])
  assert.equal(steps.at(-1), 1)
  assert.ok(illness({ health: 100, tired: 1 }, NOW) > 0)
})

test('tired is only who has not slept since they were warned', () => {
  const warned = { stage: 2, at: NOW }
  assert.equal(tiredness(warned, NOW - 1), 2)
  assert.equal(tiredness(warned, NOW + 1), 0)
  assert.equal(tiredness(undefined, undefined), 0)
})

test('tea helps those who need it, and not twice in a row', () => {
  assert.ok(canNurse({ health: LOOKS_ILL_BELOW }, NOW))
  assert.ok(!canNurse({ health: LOOKS_ILL_BELOW + 1 }, NOW))
  assert.ok(!canNurse({ health: 10, nursedAt: NOW - 1_000 }, NOW))
  assert.ok(canNurse({ health: 10, nursedAt: NOW - NURSE_EVERY_MS }, NOW))
})
