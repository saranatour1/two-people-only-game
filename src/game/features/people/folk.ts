import { serverNow } from '../../clock'
import { WINDOW } from './grandma'
import { whereabouts } from './routes'
import type { Whereabouts } from './routes'

export type Speech = {
  id: string
  says: string
  feels: 'glad' | 'fine' | 'cross' | 'furious'
  liked: boolean
  count: number
}

type Body = Whereabouts & {
  late: number
  at: number
  fedUpWaiting: boolean
  facing: number
}

const bodies = new Map<string, Body>()
const now = () => serverNow() / 1000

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

export const bodyOf = (id: string): Body => bodies.get(id) ?? onTime(id)

const CATCHES_UP_PER_S = 0.5

const WAITS_AT_MOST_S = 40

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
    isWatching: boolean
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
    !body.isExpected &&
    (isTalking || isWatching || isBlocked || (isNear && !body.fedUpWaiting))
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

export const theirTime = (id: string) => now() - (bodies.get(id)?.late ?? 0)

export const catchUp = (id: string) => bodies.delete(id)
