import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CARD_MS,
  FRAU_EBEL,
  WAITING_IN_HOUSE,
  HOME_LANE_FIELDS,
  RING_FIELDS,
  chalked,
  frauEbelsChoice,
  fieldOf,
  hasCard,
  isFloor,
  movesFor,
  newPieces,
  playMove,
  playRoll,
  runShare,
} from './museum.ts'
import type { Game } from './museum.ts'

const game = (change: Partial<Game> = {}): Game => ({
  id: 'test',
  players: [FRAU_EBEL, FRAU_EBEL],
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
  assert.equal(runShare(undefined, 'jack', 0), null)
  assert.equal(runShare(1_000, 'jack', 900), 0)
  assert.equal(runShare(1_000, 'jack', 2_500), 0.5)
  assert.equal(runShare(1_000, 'jack', 4_000), null)
})

test('only the museum has these floors, and chalk stays on one line', () => {
  assert.equal(isFloor('museum-top'), true)
  assert.equal(isFloor('flat'), false)
  assert.equal(chalked('  a \n b  '), 'a b')
})

test('a piece comes in with a one or a six, and only one of those that wait', () => {
  const waiting = [
    [WAITING_IN_HOUSE, WAITING_IN_HOUSE],
    [0, WAITING_IN_HOUSE],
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
        [0, WAITING_IN_HOUSE],
        [0, WAITING_IN_HOUSE],
      ],
      0,
      1,
    ).some(({ piece }) => piece === 1),
    false,
  )
})

test('both sides see the same field from opposite ends', () => {
  assert.equal(fieldOf(0, 0), 0)
  assert.equal(fieldOf(1, 0), RING_FIELDS / 2)
  assert.equal(fieldOf(1, RING_FIELDS / 2), 0)
  assert.equal(fieldOf(0, RING_FIELDS), null)
})

test('landing on someone sends them back to the start', () => {
  const [move] = movesFor(
    [
      [8, WAITING_IN_HOUSE],
      [0, WAITING_IN_HOUSE],
    ],
    0,
    4,
  )
  assert.deepEqual(move.kicks, { piece: 0, from: 0 })
  const after = playMove(
    game({
      pieces: [
        [8, WAITING_IN_HOUSE],
        [0, WAITING_IN_HOUSE],
      ],
    }),
    4,
    move,
  )
  assert.deepEqual(after.pieces, [
    [12, WAITING_IN_HOUSE],
    [WAITING_IN_HOUSE, WAITING_IN_HOUSE],
  ])
  assert.equal(after.turn, 1)
})

test('pieces only turn round to kick', () => {
  const back = movesFor(
    [
      [16, WAITING_IN_HOUSE],
      [0, WAITING_IN_HOUSE],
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
        [16, WAITING_IN_HOUSE],
        [1, WAITING_IN_HOUSE],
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
        [RING_FIELDS + HOME_LANE_FIELDS - 1, RING_FIELDS - 1],
        [0, 0],
      ],
      0,
      3,
    ).length,
    0,
  )
  const [home] = movesFor(
    [
      [RING_FIELDS - 1, WAITING_IN_HOUSE],
      [RING_FIELDS, WAITING_IN_HOUSE],
    ],
    0,
    2,
  )
  assert.equal(home.to, RING_FIELDS + 1)
  assert.equal(home.kicks, null)
})

test('a six rolls again, and a roll without a move passes on', () => {
  const stuck = {
    pieces: [[WAITING_IN_HOUSE, WAITING_IN_HOUSE], newPieces()[1]],
  }
  assert.equal(playRoll(game(stuck), 3).turn, 1)
  assert.equal(playRoll(game(stuck), 3).last?.move, null)
  assert.equal(playRoll(game(stuck), 6).turn, 0)
})

test('with a choice it waits, and remembers what was rolled', () => {
  const rolled = playRoll(
    game({
      pieces: [
        [4, 9],
        [0, WAITING_IN_HOUSE],
      ],
    }),
    2,
  )
  assert.equal(rolled.rolled, 2)
  assert.equal(rolled.turn, 0)
  const [move] = movesFor(rolled.pieces, 0, 2)
  const after = playMove(rolled, 2, move)
  assert.equal('rolled' in after, false)
  assert.equal(after.count, 2)
})

test('two pieces at home win', () => {
  const after = playRoll(
    game({
      pieces: [
        [RING_FIELDS, RING_FIELDS - 1],
        [0, 0],
      ],
    }),
    2,
  )
  assert.equal(after.winner, 0)
})

test('Frau Ebel kicks first and goes home second', () => {
  const kick = { piece: 0, from: 3, to: 5, kicks: { piece: 0, from: 17 } }
  const home = { piece: 1, from: RING_FIELDS - 1, to: RING_FIELDS, kicks: null }
  const walk = { piece: 1, from: 12, to: 14, kicks: null }
  assert.equal(frauEbelsChoice([walk, home, kick]), kick)
  assert.equal(frauEbelsChoice([walk, home]), home)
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
          ? playRoll(now, die())
          : playMove(
              now,
              now.rolled,
              frauEbelsChoice(movesFor(now.pieces, now.turn, now.rolled)),
            )
    }
  }
})
