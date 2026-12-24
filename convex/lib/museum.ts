import { v } from 'convex/values'

const SECOND = 1_000
const MINUTE = 60 * SECOND

/** One card for the whole flat, good for a day. */
export const CARD_PRICE = 5
export const CARD_MS = 24 * 60 * MINUTE

/** The floors, from the bottom up. Each is a `Place` in the game. */
export const FLOORS = ['museum', 'museum-up', 'museum-top'] as const
export type Floor = (typeof FLOORS)[number]
export const isFloor = (place: string | undefined): place is Floor =>
  FLOORS.some((floor) => floor === place)

/** Everything with a key or a string on it, where it is, and how long it runs. */
export const TOYS = {
  jack: { floor: 'museum', runsMs: 3 * SECOND },
  train: { floor: 'museum-up', runsMs: 45 * SECOND },
  carousel: { floor: 'museum-up', runsMs: 24 * SECOND },
} as const satisfies Record<string, { floor: Floor; runsMs: number }>
export type ToyId = keyof typeof TOYS
export const toyValidator = v.union(
  v.literal('jack'),
  v.literal('train'),
  v.literal('carousel'),
)

/** What fits on the blackboard, in letters big enough to read. */
export const MAX_CHALK = 60
/** Chalk has no line breaks. */
export const chalked = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The egg that belongs on the chess board. See EGGS in lib/people.ts. */
export const PAWN = 'pawn'

/**
 * The board game on the floor: two sides, two pieces each, once around and
 * home. How far a piece has come is counted from where its side comes in.
 */
export const RING_FIELDS = 24
/** Fields at the end that only your own pieces enter. */
export const HOME_LANE_FIELDS = 2
export const PIECES = 2
/** A piece that waits to come in. */
export const WAITING_IN_HOUSE = -1
const END = RING_FIELDS + HOME_LANE_FIELDS - 1
/** From here on, being sent back hurts. */
export const HURTS_TO_BE_SENT_BACK_FROM = 18
/** With these a piece comes in. A six also rolls again. */
const ROLLS_THAT_BRING_IN: ReadonlyArray<number> = [1, 6]
/** Frau Ebel from the ticket desk plays along when nobody else is there. */
export const FRAU_EBEL = 'desk'
export const DESK_NAME = 'Frau Ebel'
export const DESK_THINKS_MS = 2.4 * SECOND

export type Side = 0 | 1
export type Pieces = ReadonlyArray<ReadonlyArray<number>>
export type Move = {
  piece: number
  from: number
  to: number
  /** The piece of the other side that has to start over. */
  kicks: { piece: number; from: number } | null
}

const moveValidator = v.object({
  piece: v.number(),
  from: v.number(),
  to: v.number(),
  kicks: v.union(v.null(), v.object({ piece: v.number(), from: v.number() })),
})

export const gameValidator = v.object({
  id: v.string(),
  /** Who plays, in the order of the sides. */
  players: v.array(v.union(v.id('users'), v.literal(FRAU_EBEL))),
  pieces: v.array(v.array(v.number())),
  turn: v.number(),
  /** Rolled, and it is not decided yet which piece goes. */
  rolled: v.optional(v.number()),
  /** Goes up with everything that happens. */
  count: v.number(),
  /** What happened last, so that both browsers can act it out. */
  last: v.optional(
    v.object({
      side: v.number(),
      die: v.number(),
      move: v.union(v.null(), moveValidator),
    }),
  ),
  winner: v.optional(v.number()),
})
export type Game = typeof gameValidator.type
/** One step of one game, to tell them apart. */
export const stepOf = ({ id, count }: Pick<Game, 'id' | 'count'>) =>
  `${id} ${count}`

/** What a flat stores for the museum. Every field must be optional. */
export const home = v.object({
  paidUntil: v.optional(v.number()),
  /** They brought the chess piece back, and never pay again. */
  honoured: v.optional(v.boolean()),
  /** When somebody last set each toy going. */
  toys: v.optional(
    v.object({
      jack: v.optional(v.number()),
      train: v.optional(v.number()),
      carousel: v.optional(v.number()),
    }),
  ),
  chalk: v.optional(v.object({ text: v.string(), by: v.id('users') })),
  game: v.optional(gameValidator),
  /** Games won against each other. */
  wins: v.optional(v.record(v.id('users'), v.number())),
})
/** What a player takes along to their next flat for the museum. */
export const keeps = v.object({})

export type Home = typeof home.type

export const hasCard = (
  museum: Pick<Home, 'paidUntil' | 'honoured'> | undefined,
  now: number,
) => Boolean(museum?.honoured) || (museum?.paidUntil ?? 0) > now

/** How far through its run a toy is, from 0 to 1, or null when it stands still. */
export function runShare(
  startedAt: number | undefined,
  toy: ToyId,
  now: number,
): number | null {
  if (startedAt === undefined) return null
  // A clock that is a little behind must not make it wait.
  const share = Math.max(0, now - startedAt) / TOYS[toy].runsMs
  return share < 1 ? share : null
}

export const other = (side: number): Side => (side === 0 ? 1 : 0)

/** The field of the ring a piece stands on, the same for both sides. */
export const fieldOf = (side: number, step: number) =>
  step < 0 || step >= RING_FIELDS
    ? null
    : (step + (side * RING_FIELDS) / 2) % RING_FIELDS

/** One piece is on the board from the start, so that nobody only waits. */
export const newPieces = (): Array<Array<number>> =>
  [0, 1].map(() => [0, ...Array<number>(PIECES - 1).fill(WAITING_IN_HOUSE)])

/**
 * Everything this side can do with what it rolled. Pieces go forwards, except
 * to send someone back: for that they turn round, as in many German families.
 */
export function movesFor(
  pieces: Pieces,
  side: number,
  die: number,
): Array<Move> {
  const own = pieces[side]
  const theirs = pieces[other(side)]
  const step = (piece: number, to: number): Move | null => {
    const from = own[piece]
    if (to > END || own.includes(to)) return null
    const field = fieldOf(side, to)
    const hit =
      field === null
        ? -1
        : theirs.findIndex((at) => fieldOf(other(side), at) === field)
    const kicks = hit < 0 ? null : { piece: hit, from: theirs[hit] }
    return { piece, from, to, kicks }
  }
  return own.flatMap((from, piece): Array<Move> => {
    if (from === WAITING_IN_HOUSE) {
      // Those that wait are all the same.
      const goes =
        ROLLS_THAT_BRING_IN.includes(die) &&
        own.indexOf(WAITING_IN_HOUSE) === piece
      return [goes ? step(piece, 0) : null].filter((move) => move !== null)
    }
    const back =
      from < RING_FIELDS && from >= die ? step(piece, from - die) : null
    return [step(piece, from + die), back?.kicks ? back : null].filter(
      (move) => move !== null,
    )
  })
}

/** The board after a move. */
export const boardAfter = (
  pieces: Pieces,
  side: number,
  { piece, to, kicks }: Move,
) =>
  pieces.map((row, of) =>
    row.map((step, index) =>
      of === side
        ? index === piece
          ? to
          : step
        : index === kicks?.piece
          ? WAITING_IN_HOUSE
          : step,
    ),
  )

const isHome = (row: ReadonlyArray<number>) =>
  row.every((step) => step >= RING_FIELDS)

/** Moves a piece, and says whose turn it is then. */
export function playMove(game: Game, die: number, move: Move): Game {
  const { rolled: _, ...rest } = game
  const side = game.turn
  const pieces = boardAfter(game.pieces, side, move)
  return {
    ...rest,
    pieces,
    count: game.count + 1,
    last: { side, die, move },
    ...(isHome(pieces[side])
      ? { winner: side }
      : { turn: die === 6 ? side : other(side) }),
  }
}

/** Rolls. Where there is nothing to decide, the piece goes at once. */
export function playRoll(game: Game, die: number): Game {
  const moves = movesFor(game.pieces, game.turn, die)
  if (moves.length === 1) return playMove(game, die, moves[0])
  const last = { side: game.turn, die, move: null }
  const count = game.count + 1
  return moves.length > 1
    ? { ...game, count, last, rolled: die }
    : { ...game, count, last, turn: die === 6 ? game.turn : other(game.turn) }
}

/** Frau Ebel has worked here for 31 years, and shows no mercy. */
export function frauEbelsChoice(moves: ReadonlyArray<Move>): Move {
  const worth = ({ from, to, kicks }: Move) =>
    (kicks ? 100 + kicks.from : 0) + (to >= RING_FIELDS ? 50 : 0) + from
  return moves.reduce((best, move) => (worth(move) > worth(best) ? move : best))
}
