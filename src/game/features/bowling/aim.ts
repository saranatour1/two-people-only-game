import { PLACES } from '../../../../convex/lib/bowling.ts'
import type { Throw } from '../../../../convex/lib/bowling.ts'

export type Aiming = {
  place: number
  since: number
  aim: number | null
}

const SWINGS_PER_S = 0.38
const FILLS_PER_S = 0.62

export const begin = (place: number, now: number): Aiming => ({
  place,
  since: now,
  aim: null,
})

const wave = (since: number, now: number, perSecond: number) =>
  Math.PI * 2 * perSecond * ((now - since) / 1_000)

export const aimAt = ({ aim, since }: Aiming, now: number) =>
  aim ?? Math.sin(wave(since, now, SWINGS_PER_S))
export const powerAt = ({ aim, since }: Aiming, now: number) =>
  aim === null ? 0 : (1 - Math.cos(wave(since, now, FILLS_PER_S))) / 2

export const stepAside = (aiming: Aiming, by: number): Aiming =>
  aiming.aim === null
    ? {
        ...aiming,
        place: Math.min(PLACES - 1, Math.max(0, aiming.place + by)),
      }
    : aiming

export function press(aiming: Aiming, now: number): Aiming | Throw {
  if (aiming.aim === null)
    return { ...aiming, aim: aimAt(aiming, now), since: now }
  const { place, aim } = aiming
  return { place, aim, power: powerAt(aiming, now) }
}
