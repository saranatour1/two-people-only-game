import { serverNow } from '../../clock'
import type { Happening } from '../../../../convex/lib/walkies'
import { canStand } from '../../world/walker'
import { bodyOf } from '../people/folk'
import { placeBeside, standable, toward } from './steer'

/** Where the pet on the lead is right now. Changes every frame, so not state. */
export const pal = { x: Infinity, z: Infinity, turn: 0 }

/** A cat sits down behind you. That is the point. */
export const sitAt = (now: Happening) =>
  standable(placeBeside(now, 0, -0.9), canStand)
/** On the pavement beside you, for everybody to see. */
export const pileAt = (now: { x: number; z: number; turn: number }) =>
  standable(placeBeside(now, -1.2, 0.3), canStand)
/** Where the other animal waits. Bismarck is wherever his lead lets him be. */
export function strangerAt(now: Happening) {
  if (now.who !== 'bismarck')
    return standable(placeBeside(now, -0.4, 2.4), canStand)
  const { x, z, turn } = bodyOf('dogwalker')
  return placeBeside({ x, z, turn }, 0.75, 0.35)
}

/** How long a dog needs, with everybody looking the other way. */
export const SQUATS_MS = 4_500
/** How far from the other one the pet stops, nose to nose. */
const NOSE = 0.75

/** Where the pet stays for now, and nobody gets it away from there. */
export function staysAt(now: Happening): { x: number; z: number } | null {
  if (now.ends) return null
  if (now.kind === 'sit') return sitAt(now)
  if (now.kind === 'pile')
    return serverNow() - now.at < SQUATS_MS ? pileAt(now) : null
  return now.kind === 'meet' ? noseTo(now) : null
}
/** Beside the other animal, on your side of it. */
export const noseTo = (now: Happening) =>
  standable(toward(strangerAt(now), now, NOSE), canStand)

/** What is happening or has just ended, or null once it is over. */
export const isOn = (now: Happening | undefined): now is Happening =>
  now !== undefined && now.until > serverNow()
