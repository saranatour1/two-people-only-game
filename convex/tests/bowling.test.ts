import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ALL_PINS,
  FRAMES,
  PINS,
  countUp,
  framesDone,
  framesOf,
  isOver,
  isThrow,
  newGame,
  play,
  pointsOf,
  recordsAfter,
  rollOut,
  winnerOf,
} from '../lib/bowling.ts'
import type { Game } from '../lib/bowling.ts'

const STRAIGHT = { place: 6, aim: 0, power: 0.8 }
const INTO_GUTTER = { place: 0, aim: -1, power: 0.8 }

const scored = (...all: Array<Array<number>>) =>
  ({
    ...newGame(all.map((_, index) => `user${index}`)),
    players: all.map((pins, index) => ({ userId: `user${index}`, pins })),
  }) as Game

test('a strike and a spare count what comes after them', () => {
  assert.deepEqual(
    framesOf([10, 9, 1, 5, 3]).map(({ score }) => score),
    [20, 35, 43],
  )
  assert.deepEqual(
    framesOf([10, 9]).map(({ score }) => score),
    [null, null],
  )
  assert.deepEqual(
    framesOf([0, 10, 4]).map(({ score }) => score),
    [14, null],
  )
})

test('the last frame gives more throws for a strike or a spare', () => {
  const before = [1, 1, 1, 1, 1, 1, 1, 1]
  assert.equal(framesDone([...before, 3, 4]), FRAMES)
  assert.equal(framesDone([...before, 3, 7]), FRAMES - 1)
  assert.equal(framesDone([...before, 10, 10]), FRAMES - 1)
  assert.equal(pointsOf([...before, 10, 10, 10]), 8 + 30)
  assert.equal(pointsOf(Array.from({ length: 7 }, () => 10)), FRAMES * 30)
})

test('the same throw always ends the same', () => {
  assert.deepEqual(rollOut(STRAIGHT, ALL_PINS), rollOut(STRAIGHT, ALL_PINS))
})

test('the gutter hits nothing, and the middle hits a lot', () => {
  assert.equal(rollOut(INTO_GUTTER, ALL_PINS).standing, ALL_PINS)
  assert.ok(countUp(rollOut(STRAIGHT, ALL_PINS).standing) <= 4)
})

test('pins that are down stay down', () => {
  for (let standing = 1; standing < ALL_PINS; standing += 37) {
    const after = rollOut(STRAIGHT, standing).standing
    assert.equal(after & ~standing, 0)
  }
})

test('good aim is not enough for a strike every time', () => {
  let strikes = 0
  let throws = 0
  for (let aim = -0.1; aim <= 0.1; aim += 0.02)
    for (let power = 0.3; power <= 1; power += 0.05) {
      throws++
      if (!rollOut({ place: 6, aim, power }, ALL_PINS).standing) strikes++
    }
  const share = strikes / throws
  assert.ok(share > 0.08 && share < 0.5, `${share}`)
})

test('two throws, then it is the other one’s turn with all pins up', () => {
  const start = newGame(['one', 'other'])
  const once = play(start, INTO_GUTTER, 1)
  assert.equal(once.turn, 0)
  const twice = play(once, INTO_GUTTER, 2)
  assert.equal(twice.turn, 1)
  assert.equal(twice.standing, ALL_PINS)
  assert.deepEqual(twice.players[0].pins, [0, 0])
})

test('the second throw meets what the first one left', () => {
  const once = play(newGame(['one']), { ...STRAIGHT, place: 9 }, 1)
  assert.ok(once.standing !== ALL_PINS && once.standing !== 0)
  const [first] = once.players[0].pins
  assert.equal(countUp(once.standing), PINS - first)
  assert.equal(play(once, STRAIGHT, 2).last?.stood, once.standing)
})

test('every game comes to an end', () => {
  let game = newGame(['one', 'other'])
  let throws = 0
  while (!isOver(game)) {
    game = play(game, { ...STRAIGHT, place: throws % 13 }, throws)
    assert.ok(++throws <= 2 * (FRAMES * 2 + 1))
  }
  assert.ok(game.players.every(({ pins }) => framesDone(pins) === FRAMES))
})

test('more points win, and the best game is kept', () => {
  const low = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
  const high = [2, 2, 2, 2, 2, 2, 2, 2, 2, 2]
  assert.equal(winnerOf(scored(low, high)), 1)
  assert.equal(winnerOf(scored(low, low)), null)
  assert.equal(winnerOf(scored(high)), null)
  const once = recordsAfter(undefined, scored(low, high))
  const twice = recordsAfter(once, scored(high, low))
  assert.deepEqual(Object.values(twice), [
    { wins: 1, best: 20 },
    { wins: 1, best: 20 },
  ])
})

test('nobody throws from beside the lane or harder than hard', () => {
  assert.ok(isThrow(STRAIGHT))
  for (const wrong of [
    { place: 13 },
    { place: 1.5 },
    { aim: 1.1 },
    { aim: Number.NaN },
    { power: 2 },
    { power: Number.NaN },
  ])
    assert.ok(!isThrow({ ...STRAIGHT, ...wrong }), JSON.stringify(wrong))
})
