import { gearFor } from './gears.ts'

export const DIAL = { most: 60, step: 10, sweep: 240 }
const STANDS_BELOW_SPEED = 0.25

export const kmhOf = (speed: number) => Math.abs(speed) * 3.6

export const angleAt = (kmh: number) =>
  (Math.min(kmh, DIAL.most) / DIAL.most - 0.5) * DIAL.sweep

export function gearSign(speed: number, gear: number) {
  if (Math.abs(speed) < STANDS_BELOW_SPEED) return 'N'
  return speed < 0 ? 'R' : `${gear + 1}`
}

export const nextGear = (speed: number, gear: number) =>
  gearFor(Math.abs(speed), gear)
