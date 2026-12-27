import {
  ALL_PINS,
  PINS,
  countUp,
  pointsOf,
  rollOut,
  winnerOf,
} from '../../../../convex/lib/bowling.ts'
import type { Game, Home } from '../../../../convex/lib/bowling.ts'

export function outcomeOf({ stood, ...thrown }: NonNullable<Game['last']>) {
  const left = countUp(rollOut(thrown, stood).standing)
  const hit = countUp(stood) - left
  if (!left) return stood === ALL_PINS ? 'Strike!' : 'Spare!'
  if (!hit) return 'Nothing. The pins did not even notice.'
  return `${hit} of ${stood === ALL_PINS ? PINS : countUp(stood)}.`
}

export function resultOf(
  game: Game,
  records: Home['records'],
  nameOf: (userId: string) => string,
) {
  const [first, second] = game.players.map(({ userId, pins }) => ({
    name: nameOf(userId),
    points: pointsOf(pins),
    wins: records?.[userId]?.wins ?? 0,
    best: records?.[userId]?.best ?? 0,
  }))
  if (!second) return `${first.points} points. The best so far: ${first.best}.`
  const soFar = `Games won: ${first.name} ${first.wins}, ${second.name} ${second.wins}.`
  const winner = winnerOf(game)
  if (winner === null) return `${first.points} each. A draw. ${soFar}`
  const [won, lost] = winner ? [second, first] : [first, second]
  return `${won.name} won, ${won.points} to ${lost.points}. ${soFar}`
}

export function marksOf(pins: ReadonlyArray<number>) {
  let before: number | null = null
  return pins
    .map((hit) => {
      const all = (before ?? 0) + hit === PINS
      const mark = all ? (before === null ? 'X' : '/') : hit || '–'
      before = all || before !== null ? null : hit
      return mark
    })
    .join(' ')
}
