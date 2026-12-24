import type { Parking as Pose } from '../../../../convex/lib/driving'
import type { Kind } from '../../../../convex/lib/rental'

/**
 * One of them on the move. `speed` is in metres a second, and `steer` how far
 * the front wheel turns to the left, in radians.
 */
export type Rolling = Pose & { speed: number; steer: number }
/** From -1 to 1: `gas` forwards, `wheel` to the right. */
export type Hands = { gas: number; wheel: number }
export type Surface = 'street' | 'paved' | 'beside'

/**
 * How each of them goes. `fastest` is in metres a second: quicker than you run,
 * and slower than the car. The small wheels of a scooter hate grass and cobbles.
 */
export const RIDES: Record<
  Kind,
  {
    fastest: Record<Surface, number>
    /** Metres a second, each second. */
    gas: number
    /** Between the wheels, in metres. */
    base: number
    /** From its middle to either end. */
    long: number
  }
> = {
  'e-bike': {
    fastest: { street: 9.4, paved: 8, beside: 5 },
    gas: 3.4,
    base: 1.06,
    long: 0.82,
  },
  'e-scooter': {
    fastest: { street: 7.8, paved: 6.4, beside: 2.8 },
    gas: 4.4,
    base: 0.86,
    long: 0.55,
  },
}
const BRAKES = 7.5
const ROLLS = 1.1
/** Below this, in metres a second, a foot goes down and it soon stands. */
const STANDS_SOON_BELOW_SPEED = 1.4
const STOPS = 3
/** Slowing down where the ground gets worse. */
const SLOWING_ON_BAD_GROUND = 5
/** Pushed backwards with the feet. */
const BACKWARDS_SPEED = 1.3
/** The most the front wheel turns, and the most that a bend may push. */
const MAX_STEER_ANGLE = 0.75
const PUSH = 5.2
const GRIP = { turns: 6, returns: 9 }
/** Slower than this you lift it round on the spot, in radians a second. */
const LIFTED_ROUND_BELOW_SPEED = { below: 0.7, turns: 1.9 }
const STEP = 0.15
/** Turns that get it along a wall, in radians, the smallest first. */
const WALL_ESCAPE_ANGLES = [0.05, -0.05, 0.15, -0.15]
/** Never more than this for every metre, or it would spin round at a wall. */
const MAX_ESCAPE_TURN_PER_M = 2
/** How much speed is lost for every radian of those. */
const SPEED_LOST_PER_ESCAPE_TURN = 0.9

const towards = (value: number, goal: number, most: number) =>
  value < goal ? Math.min(goal, value + most) : Math.max(goal, value - most)

/** A point beside the middle of it: `left` of it, and `ahead`. */
export function fromMiddle({ x, z, turn }: Pose, left: number, ahead: number) {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  return { x: x + cos * left + sin * ahead, z: z - sin * left + cos * ahead }
}

type Blocked = (x: number, z: number) => boolean
/** Whoever looks whether a place is free keeps this much room themselves. */
const ROOM_KEPT_M = 0.3
const hitsAt = (pose: Pose, long: number, blocked: Blocked) =>
  [-1, -0.5, 0, 0.5, 1].filter((share) => {
    const { x, z } = fromMiddle(pose, 0, share * (long - ROOM_KEPT_M))
    return blocked(x, z)
  }).length

/** How fast it turns to the left for every metre. */
export const bendOf = (kind: Kind, steer: number) =>
  Math.tan(steer) / RIDES[kind].base

/** Moves it for one frame. Says how hard it hit something, or 0. */
export function roll(
  kind: Kind,
  it: Rolling,
  { gas, wheel }: Hands,
  {
    surface,
    stop,
    blocked,
  }: { surface: Surface; stop: boolean; blocked: Blocked },
  seconds: number,
): number {
  const { fastest, gas: power, long, base } = RIDES[kind]
  const limit = fastest[surface]
  const lock = Math.min(
    MAX_STEER_ANGLE,
    Math.atan((base * PUSH) / (it.speed ** 2 || 1e-6)),
  )
  const grip = wheel === 0 ? GRIP.returns : GRIP.turns
  const steer =
    it.steer + (-wheel * lock - it.steer) * (1 - Math.exp(-grip * seconds))
  // Whoever gets faster in a bend has to open it.
  it.steer = Math.min(lock, Math.max(-lock, steer))

  const { speed } = it
  if (stop || gas * speed < 0) it.speed = towards(speed, 0, BRAKES * seconds)
  else if (gas > 0)
    it.speed = towards(
      speed,
      limit,
      (speed > limit ? SLOWING_ON_BAD_GROUND : power * (1.15 - speed / limit)) *
        seconds,
    )
  else if (gas < 0) it.speed = towards(speed, -BACKWARDS_SPEED, 4 * seconds)
  else
    it.speed = towards(
      speed,
      0,
      (speed > limit
        ? SLOWING_ON_BAD_GROUND
        : speed < STANDS_SOON_BELOW_SPEED
          ? STOPS
          : ROLLS) * seconds,
    )

  let hits = hitsAt(it, long, blocked)
  /** Goes there, unless that is further into something. */
  const goTo = (pose: Pose) => {
    const there = hitsAt(pose, long, blocked)
    if (there > hits) return false
    hits = there
    Object.assign(it, pose)
    return true
  }
  const goOn = (turn: number, metres: number): Pose => ({
    x: it.x + Math.sin(turn) * metres,
    z: it.z + Math.cos(turn) * metres,
    turn,
  })

  // Light enough to be turned round by hand, also with the nose at a wall.
  if (
    Math.abs(it.speed) < LIFTED_ROUND_BELOW_SPEED.below &&
    wheel !== 0 &&
    gas !== 0
  ) {
    const turn =
      it.turn -
      wheel * Math.sign(gas) * LIFTED_ROUND_BELOW_SPEED.turns * seconds
    if (!goTo({ x: it.x, z: it.z, turn })) goTo(goOn(turn, -0.05))
  }

  const distance = it.speed * seconds
  const steps = Math.ceil(Math.abs(distance) / STEP)
  for (let i = 0; i < steps; i++) {
    const metres = distance / steps
    const turn = it.turn + metres * bendOf(kind, it.steer)
    if (goTo(goOn(turn, metres))) continue
    const by = WALL_ESCAPE_ANGLES.find(
      (aside) =>
        Math.abs(aside) < Math.abs(metres) * MAX_ESCAPE_TURN_PER_M &&
        goTo(goOn(it.turn + aside, metres)),
    )
    if (by !== undefined) {
      it.speed *= Math.exp(-SPEED_LOST_PER_ESCAPE_TURN * Math.abs(by))
      continue
    }
    const hard = Math.abs(it.speed)
    it.speed = hard > 2 ? -it.speed * 0.1 : 0
    return hard
  }
  return 0
}

/** Half the width of the way that has to be free of people. */
const BRAKING_LANE_HALF = 0.6
/** Whether it has to brake for somebody. */
export const mustStopFor = (
  kind: Kind,
  it: Rolling,
  people: ReadonlyArray<{ x: number; z: number }>,
  gas: number,
) => {
  const way = Math.sign(it.speed || gas)
  const { long } = RIDES[kind]
  const reach =
    long + 0.8 + it.speed ** 2 / (2 * BRAKES) + Math.abs(it.speed) * 0.1
  return (
    way !== 0 &&
    people.some((one) => {
      const [dx, dz] = [one.x - it.x, one.z - it.z]
      const ahead = (dx * Math.sin(it.turn) + dz * Math.cos(it.turn)) * way
      const aside = dx * Math.cos(it.turn) - dz * Math.sin(it.turn)
      return ahead > 0.2 && ahead < reach && Math.abs(aside) < BRAKING_LANE_HALF
    })
  )
}
