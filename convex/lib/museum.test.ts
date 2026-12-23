import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CARD_MS,
  DESK,
  HOUSE,
  LANE,
  RING,
  chalked,
  deskChoice,
  fieldOf,
  hasCard,
  isFloor,
  movesFor,
  newPieces,
  play,
  roll,
  running,
} from './museum.ts'
import type { Game } from './museum.ts'

const game = (change: Partial<Game> = {}): Game => ({
  id: 'test',
  players: [DESK, DESK],
  pieces: newPieces(),
  turn: 0,
  count: 0,
  ...change,
})

test('a card lasts a day, and forever once the pawn is back', () => {
  assert.equal(hasCard(undefined, 0), false)
  assert.equal(hasCard({ paidUntil: CARD_MS }, CARD_MS - 1), true)
  assert.equal(hasCard({ paidUntil: CARD_MS }, CARD_MS), false)
  assert.equal(hasCard({ honoured: true }, Infinity), true)
})

test('toys run for a while and then stand still', () => {
  assert.equal(running(undefined, 'jack', 0), null)
  assert.equal(running(1_000, 'jack', 900), 0)
  assert.equal(running(1_000, 'jack', 2_500), 0.5)
  assert.equal(running(1_000, 'jack', 4_000), null)
})

test('only the museum has these floors, and chalk stays on one line', () => {
  assert.equal(isFloor('museum-top'), true)
  assert.equal(isFloor('flat'), false)
  assert.equal(chalked('  a \n b  '), 'a b')
})

test('a piece comes in with a one or a six, and only one of those that wait', () => {
  const waiting = [
    [HOUSE, HOUSE],
    [0, HOUSE],
  ]
  assert.equal(movesFor(waiting, 0, 3).length, 0)
  for (const die of [1, 6])
    assert.deepEqual(
      movesFor(waiting, 0, die).map(({ piece, to }) => [piece, to]),
      [[0, 0]],
    )
  // Not onto a piece of your own.
  assert.equal(
    movesFor(
      [
        [0, HOUSE],
        [0, HOUSE],
      ],
      0,
      1,
    ).some(({ piece }) => piece === 1),
    false,
  )
})

test('both sides see the same field from opposite ends', () => {
  assert.equal(fieldOf(0, 0), 0)
  assert.equal(fieldOf(1, 0), RING / 2)
  assert.equal(fieldOf(1, RING / 2), 0)
  assert.equal(fieldOf(0, RING), null)
})

test('landing on someone sends them back to the start', () => {
  const [move] = movesFor(
    [
      [8, HOUSE],
      [0, HOUSE],
    ],
    0,
    4,
  )
  assert.deepEqual(move.kicks, { piece: 0, from: 0 })
  const after = play(
    game({
      pieces: [
        [8, HOUSE],
        [0, HOUSE],
      ],
    }),
    4,
    move,
  )
  assert.deepEqual(after.pieces, [
    [12, HOUSE],
    [HOUSE, HOUSE],
  ])
  assert.equal(after.turn, 1)
})

test('pieces only turn round to kick', () => {
  const back = movesFor(
    [
      [16, HOUSE],
      [0, HOUSE],
    ],
    0,
    4,
  )
  assert.deepEqual(
    back.map(({ to }) => to),
    [20, 12],
  )
  assert.equal(
    movesFor(
      [
        [16, HOUSE],
        [1, HOUSE],
      ],
      0,
      4,
    ).length,
    1,
  )
})

test('nobody overshoots, and nobody is kicked at home', () => {
  assert.equal(
    movesFor(
      [
        [RING + LANE - 1, RING - 1],
        [0, 0],
      ],
      0,
      3,
    ).length,
    0,
  )
  const [home] = movesFor(
    [
      [RING - 1, HOUSE],
      [RING, HOUSE],
    ],
    0,
    2,
  )
  assert.equal(home.to, RING + 1)
  assert.equal(home.kicks, null)
})

test('a six rolls again, and a roll without a move passes on', () => {
  const stuck = { pieces: [[HOUSE, HOUSE], newPieces()[1]] }
  assert.equal(roll(game(stuck), 3).turn, 1)
  assert.equal(roll(game(stuck), 3).last?.move, null)
  assert.equal(roll(game(stuck), 6).turn, 0)
})

test('with a choice it waits, and remembers what was rolled', () => {
  const rolled = roll(
    game({
      pieces: [
        [4, 9],
        [0, HOUSE],
      ],
    }),
    2,
  )
  assert.equal(rolled.rolled, 2)
  assert.equal(rolled.turn, 0)
  const [move] = movesFor(rolled.pieces, 0, 2)
  const after = play(rolled, 2, move)
  assert.equal('rolled' in after, false)
  assert.equal(after.count, 2)
})

test('two pieces at home win', () => {
  const after = roll(
    game({
      pieces: [
        [RING, RING - 1],
        [0, 0],
      ],
    }),
    2,
  )
  assert.equal(after.winner, 0)
})

test('Frau Ebel kicks first and goes home second', () => {
  const kick = { piece: 0, from: 3, to: 5, kicks: { piece: 0, from: 17 } }
  const home = { piece: 1, from: RING - 1, to: RING, kicks: null }
  const walk = { piece: 1, from: 12, to: 14, kicks: null }
  assert.equal(deskChoice([walk, home, kick]), kick)
  assert.equal(deskChoice([walk, home]), home)
})

test('every game ends', () => {
  let seed = 5
  const die = () => {
    seed = (seed * 16807) % 2147483647
    return 1 + (seed % 6)
  }
  for (let round = 0; round < 200; round++) {
    let now = game()
    for (let step = 0; now.winner === undefined; step++) {
      assert.ok(step < 2_000)
      now =
        now.rolled === undefined
          ? roll(now, die())
          : play(
              now,
              now.rolled,
              deskChoice(movesFor(now.pieces, now.turn, now.rolled)),
            )
    }
  }
})
