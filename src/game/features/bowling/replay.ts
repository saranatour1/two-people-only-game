import {
  PIN_SPOTS,
  SWING_S,
  isUp,
  startRoll,
  stepRoll,
} from '../../../../convex/lib/bowling.ts'
import type { Game, Roll } from '../../../../convex/lib/bowling.ts'

export const SETTLES_FOR_S = 1.3
const SET_DOWN_S = 0.6
const LIFTED_M = 0.75
const FALLS_IN_S = 0.32

export type PinNow = {
  x: number
  y: number
  up: number
  tilt: number
  way: number
}
export type Replay = {
  roll: Roll
  ways: Array<number>
  endsAt: number
  down: number
}

type Last = NonNullable<Game['last']>

export const newReplay = (last: Last, lasts: number): Replay => ({
  roll: startRoll(last, last.stood),
  ways: PIN_SPOTS.map(() => 0),
  endsAt: lasts,
  down: 0,
})

export function playTo({ roll, ways, endsAt }: Replay, seconds: number) {
  const until = Math.min(seconds - SWING_S, endsAt)
  while (roll.seconds < until) stepRoll(roll)
  roll.pins.forEach((pin, index) => {
    if (pin && Math.hypot(pin.vx, pin.vy) > 0.05)
      ways[index] = Math.atan2(pin.vx, -pin.vy)
  })
}

const isPlaying = ({ endsAt }: Replay, seconds: number) =>
  seconds < SWING_S + endsAt + SETTLES_FOR_S

export function pinAt(
  replay: Replay | null,
  seconds: number,
  pin: number,
  standing: number,
): PinNow | null {
  if (replay && isPlaying(replay, seconds)) {
    const { roll, ways } = replay
    const now = roll.pins[pin]
    if (!now) return null
    const since = now.hitAt === null ? 0 : seconds - SWING_S - now.hitAt
    const fallen = Math.min(1, since / FALLS_IN_S)
    return {
      x: now.x,
      y: now.y,
      up: 0,
      tilt: fallen * fallen * (Math.PI / 2),
      way: ways[pin],
    }
  }
  if (!isUp(standing, pin)) return null
  const after = replay
    ? seconds - SWING_S - replay.endsAt - SETTLES_FOR_S
    : Infinity
  const left = Math.max(0, 1 - after / SET_DOWN_S)
  return { ...PIN_SPOTS[pin], up: left * LIFTED_M, tilt: 0, way: 0 }
}
