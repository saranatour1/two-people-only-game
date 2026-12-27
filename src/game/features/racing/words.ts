import {
  LAST_ONE_HAS_MS,
  formatLap,
  isRunning,
  isWaiting,
  resultOf,
} from '../../../../convex/lib/racing.ts'
import type { Colour, State } from '../../../../convex/lib/racing.ts'
import type { Id } from '../../../../convex/_generated/dataModel'

type UserId = Id<'users'>
export type Phase =
  'free' | 'waiting' | 'countdown' | 'racing' | 'done' | 'over'

export function phaseOf(
  state: State,
  me: UserId,
  now: number,
  satDownAt = 0,
  isPartnerDriving = true,
): Phase {
  const { startsAt, endedAt } = state
  const round = Object.hasOwn(state.rounds, me) ? state.rounds[me] : null
  if (!round) return 'free'
  if (isWaiting(state, me)) return 'waiting'
  if (round.gaveUp) return 'free'
  if (endedAt !== undefined || !isRunning(state, now))
    return (endedAt ?? now) < satDownAt ? 'free' : 'over'
  if (round.timeMs !== undefined) {
    if (isPartnerDriving) return 'done'
    return startsAt! + round.timeMs < satDownAt ? 'free' : 'over'
  }
  return now < startsAt! ? 'countdown' : 'racing'
}

type Partner = {
  id: UserId
  name: string
  colour: Colour | null
  online: boolean
}

export const isDriving = (partner: Partner | null) =>
  partner !== null && partner.online && partner.colour !== null

export function news(
  state: State,
  me: UserId,
  partner: Partner | null,
  free: Colour,
  now: number,
  satDownAt = 0,
): string | null {
  const phase = phaseOf(state, me, now, satDownAt, isDriving(partner))
  const name = partner?.name ?? 'Your partner'
  if (phase === 'waiting')
    return partner?.colour
      ? `Waiting until ${name} is ready.`
      : `Waiting for ${name} to get into the ${free} car.`
  const mine = state.rounds[me]?.timeMs
  const theirs = partner ? state.rounds[partner.id] : undefined
  if (phase === 'racing' && theirs?.gaveUp) return `${name} gave up.`
  if (phase === 'racing')
    return theirs?.timeMs === undefined
      ? null
      : `${name} is there. ${formatLap(theirs.timeMs)}. You get ${LAST_ONE_HAS_MS / 1000} more seconds.`
  if (phase === 'done') return `${formatLap(mine!)}. ${name} is still driving.`
  if (phase !== 'over') return null
  if (mine === undefined)
    return theirs?.timeMs === undefined
      ? 'The race is over. Nobody got there in time.'
      : `The race is over. ${name} won in ${formatLap(theirs.timeMs)}.`
  if (!theirs) {
    const best = state.scores[me]?.bestMs ?? mine
    return best < mine
      ? `${formatLap(mine)}. Your best is ${formatLap(best)}.`
      : `${formatLap(mine)}. That is your best time.`
  }
  if (theirs.timeMs === undefined)
    return `You won in ${formatLap(mine)}. ${name} gave up.`
  const { winner } = resultOf(state)
  if (!winner) return `A dead heat. You both needed ${formatLap(mine)}.`
  return winner === me
    ? `You won in ${formatLap(mine)}. ${name} needed ${formatLap(theirs.timeMs)}.`
    : `${name} won in ${formatLap(theirs.timeMs)}. You needed ${formatLap(mine)}.`
}
