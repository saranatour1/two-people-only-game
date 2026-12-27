import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Id } from '../_generated/dataModel'

type UserId = Id<'users'>

export const COLOURS = ['red', 'blue'] as const
export type Colour = (typeof COLOURS)[number]
export type RaceMove = `race-${Colour}`

const MOVES: Record<string, Colour> = { 'race-red': 'red', 'race-blue': 'blue' }
export const colourOf = (move: string | undefined): Colour | null =>
  move !== undefined && Object.hasOwn(MOVES, move) ? MOVES[move] : null

export const LINE = { x: -117.4, z: 0.1, turn: 0.05 }
export const AT_LINE_M = 25

export const COUNTDOWN_MS = 5_000
export const FASTEST_LAP_MS = 35_000
export const LONGEST_RACE_MS = 5 * 60_000
export const LAST_ONE_HAS_MS = 90_000
const CLOCKS_DIFFER_MS = 2_000
const NEWS_TAKES_MS = 15_000

const roundValidator = v.object({
  timeMs: v.optional(v.number()),
  gaveUp: v.optional(v.boolean()),
})
const scoreValidator = v.object({
  wins: v.number(),
  bestMs: v.optional(v.number()),
})
export const home = v.object({
  startsAt: v.optional(v.number()),
  endedAt: v.optional(v.number()),
  rounds: v.record(v.id('users'), roundValidator),
  scores: v.record(v.id('users'), scoreValidator),
})
export type State = Infer<typeof home>
export const NOTHING: State = { rounds: {}, scores: {} }
export const keeps = v.object({})

const tenths = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
export const formatLap = (ms: number) => `${tenths.format(ms / 1000)}\u00a0s`

type Racer = { spot?: { place: string; gesture?: { id: string } } }
export const isAtWheel = ({ spot }: Racer) =>
  spot?.place === 'town' && colourOf(spot.gesture?.id) !== null
export const isRacer = (resident: Racer & { online?: boolean }) =>
  resident.online === true && isAtWheel(resident)

export const isAtLine = (spot: { x: number; z: number }) =>
  Math.hypot(spot.x - LINE.x, spot.z - LINE.z) < AT_LINE_M

const longestOf = ({ rounds }: State) =>
  Math.min(
    LONGEST_RACE_MS,
    ...Object.values(rounds).map(
      ({ timeMs = Infinity }) => timeMs + LAST_ONE_HAS_MS,
    ),
  )
export const isRunning = (state: State, now: number) =>
  state.startsAt !== undefined &&
  state.endedAt === undefined &&
  now < state.startsAt + longestOf(state)

export const isWaiting = (
  { startsAt, rounds }: State,
  userId: UserId | undefined,
) =>
  startsAt === undefined &&
  userId !== undefined &&
  Object.hasOwn(rounds, userId)

const isDone = ({ timeMs, gaveUp }: State['rounds'][UserId]) =>
  timeMs !== undefined || gaveUp === true

export function ready(
  state: State,
  by: UserId,
  partner: UserId | null,
  now: number,
): State {
  const starts = partner === null || isWaiting(state, partner)
  return {
    scores: state.scores,
    rounds: { [by]: {}, ...(partner && starts && { [partner]: {} }) },
    ...(starts && { startsAt: now + COUNTDOWN_MS }),
  }
}

export function finish(
  state: State,
  by: UserId,
  timeMs: number,
  now: number,
): State | null {
  const { startsAt, rounds, scores } = state
  if (!isRunning(state, now) || !Object.hasOwn(rounds, by)) return null
  if (isDone(rounds[by])) return null
  const passed = now - startsAt!
  if (
    !(timeMs >= FASTEST_LAP_MS) ||
    timeMs > passed + CLOCKS_DIFFER_MS ||
    timeMs < passed - NEWS_TAKES_MS
  )
    return null
  const { wins = 0, bestMs = Infinity } = scores[by] ?? {}
  return {
    ...state,
    rounds: { ...rounds, [by]: { timeMs } },
    scores: { ...scores, [by]: { wins, bestMs: Math.min(bestMs, timeMs) } },
  }
}

export function giveUp(state: State, by: UserId): State {
  const { startsAt, endedAt, rounds } = state
  if (!Object.hasOwn(rounds, by) || endedAt !== undefined) return state
  if (startsAt === undefined) {
    const { [by]: _, ...others } = rounds
    return { ...state, rounds: others }
  }
  if (isDone(rounds[by])) return state
  return { ...state, rounds: { ...rounds, [by]: { gaveUp: true } } }
}

export type Result = {
  winner: UserId | null
  loser: UserId | null
  times: Record<UserId, number>
}

export function resultOf({ rounds }: State): Result {
  const all = Object.entries(rounds) as Array<[UserId, State['rounds'][UserId]]>
  const times = Object.fromEntries(
    all.flatMap(([id, { timeMs }]) =>
      timeMs === undefined ? [] : [[id, timeMs]],
    ),
  )
  const [first, second] = all
    .map(([id, { timeMs = Infinity }]) => ({ id, timeMs }))
    .sort((one, other) => one.timeMs - other.timeMs)
  const isWon = second !== undefined && first.timeMs < second.timeMs
  return {
    winner: isWon ? first.id : null,
    loser: isWon ? second.id : null,
    times,
  }
}

export function conclude(
  state: State,
  isStillDriving: (id: UserId) => boolean,
  now: number,
): State {
  const { startsAt, endedAt, rounds, scores } = state
  if (startsAt === undefined || endedAt !== undefined) return state
  const isLate = !isRunning(state, now)
  const closed = Object.fromEntries(
    (Object.keys(rounds) as Array<UserId>).map((id) => {
      const round = rounds[id]
      if (isDone(round)) return [id, round]
      return [id, isLate || !isStillDriving(id) ? { gaveUp: true } : round]
    }),
  )
  if (!Object.values(closed).every(isDone)) return state
  const ended = { ...state, rounds: closed, endedAt: now }
  const { winner } = resultOf(ended)
  if (!winner) return ended
  const { wins = 0, ...score } = scores[winner] ?? {}
  return {
    ...ended,
    scores: { ...scores, [winner]: { ...score, wins: wins + 1 } },
  }
}

export function diaryLine(
  before: State,
  after: State,
  nameOf: (id: UserId) => string,
): { by: UserId; text: string } | null {
  if (before.endedAt !== undefined || after.endedAt === undefined) return null
  const { winner, loser, times } = resultOf(after)
  if (winner && loser)
    return {
      by: winner,
      text:
        times[loser] === undefined
          ? `${nameOf(winner)} won the car race. ${nameOf(loser)} gave up.`
          : `${nameOf(winner)} won the car race in ${formatLap(times[winner])}. ${nameOf(loser)} needed ${formatLap(times[loser])}.`,
    }
  return null
}

export function without(state: State, userId: UserId): State {
  const { [userId]: _, ...rounds } = state.rounds
  const { [userId]: __, ...scores } = state.scores
  return { ...state, rounds, scores }
}
