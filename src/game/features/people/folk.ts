import { serverNow } from '../../clock'
import { WINDOW } from './grandma'
import { whereabouts } from './routes'
import type { Whereabouts } from './routes'

/** Something a townsperson just said to you. */
export type Speech = {
  id: string
  says: string
  feels: 'glad' | 'fine' | 'cross' | 'furious'
  /** They like you more than before. */
  liked: boolean
  /** Tells the same line apart from the last time. */
  count: number
}

type Body = Whereabouts & {
  /** Seconds they are behind with their day, because you stopped them. */
  late: number
  /** When they last did anything, in seconds. */
  at: number
  /** They waited long enough and go on, whether you still stand there or not. */
  fedUpWaiting: boolean
  /** The way they look, which is at you while they wait. */
  facing: number
}

/** The people drawn on this screen. They change every frame, so not state. */
const bodies = new Map<string, Body>()
const now = () => serverNow() / 1000

/** Grandma is above one spot while she is not in the street. */
function onTime(id: string): Body {
  const place = whereabouts(id, now()) ?? {
    ...WINDOW.below,
    turn: 0,
    speed: 0,
    does: null,
    round: 0,
  }
  return {
    ...place,
    late: 0,
    at: now(),
    fedUpWaiting: false,
    facing: place.turn,
  }
}

/** Where someone is right now, whether or not anybody is there to see it. */
export const bodyOf = (id: string): Body => bodies.get(id) ?? onTime(id)

/** Seconds they catch up on in one second. */
const CATCHES_UP_PER_S = 0.5

/** They have things to do. It also keeps them in one place for both players. */
const WAITS_AT_MOST_S = 40

/**
 * Goes on with their day, or waits for a player who stands there. They always
 * finish what they were saying. Goes by the clock, not by how fast it draws, or
 * they would jump on a slow computer.
 */
export function liveOn(
  id: string,
  {
    isNear,
    isTalking,
    isWatching,
    isBlocked,
  }: {
    isNear: boolean
    isTalking: boolean
    /** They stand and look at you, because you are up to something. */
    isWatching: boolean
    /** Something stands in their way, such as a car. No patience helps there. */
    isBlocked: boolean
  },
): Body & { waits: boolean } {
  const body = bodies.get(id) ?? onTime(id)
  bodies.set(id, body)
  const seconds = now() - body.at
  body.at = now()
  if (body.late >= WAITS_AT_MOST_S) body.fedUpWaiting = true
  if (!isNear) body.fedUpWaiting = false
  const waits =
    isTalking || isWatching || isBlocked || (isNear && !body.fedUpWaiting)
  if (waits) {
    body.late += seconds
    body.speed = 0
    return Object.assign(body, { waits })
  }
  const catchUp = Math.min(body.late, seconds * CATCHES_UP_PER_S)
  body.late -= catchUp
  Object.assign(body, whereabouts(id, now() - body.late))
  if (catchUp) body.speed *= 1 + CATCHES_UP_PER_S
  return Object.assign(body, { waits })
}

/** The moment of their day they have got to, which is late if you kept them. */
export const theirTime = (id: string) => now() - (bodies.get(id)?.late ?? 0)

/** Nobody saw them, so they are back on time. */
export const catchUp = (id: string) => bodies.delete(id)
