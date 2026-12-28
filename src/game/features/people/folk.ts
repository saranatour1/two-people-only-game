import { serverNow } from '../../clock'
import { WINDOW } from './grandma'
import { placeIn, worldOf } from './outings'
import type { World } from './outings'
import { rideTime } from '../heidepark/clock'
import { watcher } from '../../outdoors/viewer'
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

const UNSEEN_BEYOND_M = 60
const STEPS_ON_M = 25
const worlds = new Map<string, World>()
const isUnseen = (place: { x: number; z: number } | null) => {
  if (!place) return true
  const you = watcher()
  return Math.hypot(place.x - you.x, place.z - you.z) > UNSEEN_BEYOND_M
}
export function worldNow(id: string): World {
  const wanted = worldOf(id, now())
  const last = worlds.get(id) ?? wanted
  const goes =
    wanted === last ||
    (isUnseen(placeIn(last, id, now())) && isUnseen(placeIn(wanted, id, now())))
  const world = goes ? wanted : last
  worlds.set(id, world)
  return world
}
function placeNow(id: string, late: number) {
  const world = worldNow(id)
  if (world === 'town') return placeIn(world, id, now() - late)
  const seconds = rideTime() / 1000
  const punctual = placeIn(world, id, seconds)
  if (!late) return punctual
  const behind = placeIn(world, id, seconds - late)
  if (!behind || !punctual) return punctual
  const isRiding = Boolean(behind.rides)
  const missesTheRide =
    Boolean(punctual.rides) &&
    Math.hypot(behind.x - punctual.x, behind.z - punctual.z) > STEPS_ON_M
  return isRiding || (punctual.rides && !missesTheRide) ? punctual : behind
}

function onTime(id: string): Body {
  const place = placeNow(id, 0) ?? {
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
export function seatNow(id: string) {
  const seat = bodyOf(id).rides ? placeIn('park', id, rideTime() / 1000) : null
  return seat?.rides ? seat : null
}

const CATCHES_UP_PER_S = 0.5
const NOWHERE_ELSE = {
  sits: false,
  isExpected: false,
  floor: undefined,
  rides: undefined,
}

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
  Object.assign(body, NOWHERE_ELSE, placeNow(id, body.late))
  if (body.rides) body.late = 0
  if (catchUp) body.speed *= 1 + CATCHES_UP_PER_S
  return Object.assign(body, { waits })
}

export const theirTime = (id: string) => now() - (bodies.get(id)?.late ?? 0)

export const catchUp = (id: string) => bodies.delete(id)
