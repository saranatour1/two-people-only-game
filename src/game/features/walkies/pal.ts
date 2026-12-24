import { serverNow } from '../../clock'
import { DOG_SQUATS_MS } from '../../../../convex/lib/walkies'
import type { Happening } from '../../../../convex/lib/walkies'
import { canStand } from '../../world/walker'
import { bodyOf } from '../people/folk'
import { placeBeside, standable, toward } from './steer'

export const pal = { x: Infinity, z: Infinity, turn: 0 }

export const sitAt = (now: Happening) =>
  standable(placeBeside(now, 0, -0.9), canStand)
export const pileAt = (now: { x: number; z: number; turn: number }) =>
  standable(placeBeside(now, -1.2, 0.3), canStand)
export function strangerAt(now: Happening) {
  if (now.who !== 'bismarck')
    return standable(placeBeside(now, -0.4, 2.4), canStand)
  const { x, z, turn } = bodyOf('dogwalker')
  return placeBeside({ x, z, turn }, 0.75, 0.35)
}

const NOSE_TO_NOSE_M = 0.75

export function staysAt(now: Happening): { x: number; z: number } | null {
  if (now.ends) return null
  if (now.kind === 'sit') return sitAt(now)
  if (now.kind === 'pile')
    return serverNow() - now.at < DOG_SQUATS_MS ? pileAt(now) : null
  return now.kind === 'meet' ? noseTo(now) : null
}
export const noseTo = (now: Happening) =>
  standable(toward(strangerAt(now), now, NOSE_TO_NOSE_M), canStand)

export const isOn = (now: Happening | undefined): now is Happening =>
  now !== undefined && now.until > serverNow()
