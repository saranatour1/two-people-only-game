import type { Place } from './world/levels.ts'

export type Spot = {
  place: Place
  x: number
  z: number
  turn: number
  carrying: string | null
  gesture?: { id: string; count: number }
}

type Where = Pick<Spot, 'place' | 'x' | 'z' | 'turn'>

/** Further than anyone runs between two steps: they were put there. */
const LEAP = 5

const isWalk = (from: Where, to: Where) =>
  from.place === to.place && Math.hypot(to.x - from.x, to.z - from.z) <= LEAP

/** Where somebody is between two of their steps. */
export function between<At extends Where>(from: At, to: At, share: number): At {
  if (!isWalk(from, to)) return from
  const turn = to.turn - from.turn
  return {
    ...from,
    x: from.x + (to.x - from.x) * share,
    z: from.z + (to.z - from.z) * share,
    // The short way round.
    turn: from.turn + Math.atan2(Math.sin(turn), Math.cos(turn)) * share,
  }
}

/** A pause this long is not a step under way, but somebody who stood still. */
const LONGEST_STEP_MS = 400
const SHORTEST_STEP_MS = 100

/**
 * For somebody you only hear a place from now and then: a neighbour, or a
 * partner whose page is from before steps came in batches. Walks to each place
 * in the time it took to hear of it, so that they do not lurch.
 */
export function evenly<At extends Where>() {
  let from: At | null = null
  let to: At | null = null
  let since = 0
  let lasts = SHORTEST_STEP_MS
  const at = (now: number) =>
    from && to && now < since + lasts
      ? // What they carry and do is news, and does not wait.
        { ...to, ...wayOf(between(from, to, (now - since) / lasts)) }
      : to
  return (spot: At, now: number): At => {
    if (!to || !isSameSpot(spot, to)) {
      const reached = at(now)
      from = reached && isWalk(reached, spot) ? reached : null
      lasts = Math.min(Math.max(now - since, SHORTEST_STEP_MS), LONGEST_STEP_MS)
      since = now
    }
    to = spot
    return at(now) ?? spot
  }
}

const wayOf = ({ x, z, turn }: Where) => ({ x, z, turn })

const isSameSpot = (a: Where, b: Where) =>
  a === b || JSON.stringify(a) === JSON.stringify(b)
