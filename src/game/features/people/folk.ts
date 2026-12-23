import { WINDOW } from './grandma'
import { whereabouts } from './routes'
import type { Whereabouts } from './routes'

/** Something a townsperson just said to you. */
export type Speech = {
  id: string
  says: string
  /** Above 0 they like you more than before, below 0 less. */
  change: number
  /** Tells the same line apart from the last time. */
  count: number
}

type Body = Whereabouts & {
  /** Seconds they are behind with their day, because you stopped them. */
  late: number
}

/** The people drawn on this screen. They change every frame, so not state. */
const bodies = new Map<string, Body>()
const now = () => Date.now() / 1000

/** Grandma spends her day above one spot. */
const onTime = (id: string): Body => ({
  ...(whereabouts(id, now()) ?? {
    ...WINDOW.below,
    turn: 0,
    speed: 0,
    does: null,
    round: 0,
  }),
  late: 0,
})

/** Where someone is right now, whether or not anybody is there to see it. */
export const bodyOf = (id: string): Body => bodies.get(id) ?? onTime(id)

/** Seconds they catch up on in one second. */
const HURRY = 0.5

/** Goes on with their day, or waits for whoever is talking to them. */
export function liveOn(id: string, waits: boolean, seconds: number): Body {
  const body = bodies.get(id) ?? onTime(id)
  bodies.set(id, body)
  if (waits) {
    body.late += seconds
    body.speed = 0
    return body
  }
  const catchUp = Math.min(body.late, seconds * HURRY)
  body.late -= catchUp
  Object.assign(body, whereabouts(id, now() - body.late))
  if (catchUp) body.speed *= 1 + HURRY
  return body
}

/** Nobody saw them, so they are back on time. */
export const catchUp = (id: string) => bodies.delete(id)
