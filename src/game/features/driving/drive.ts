import type { Parking as Pose } from '../../../../convex/lib/driving'
import { HALF_CAR } from '../../outdoors/obstacles.ts'

/** A car on the move. Metres a second, and radians that the front wheels turn. */
export type Moving = Pose & { speed: number; steer: number }
/** From -1 to 1: `gas` forwards, `wheel` to the right. */
export type Hands = { gas: number; wheel: number }

/** How far the axles are from the middle, and how large the wheels are. */
export const AXLES = { front: 1.32, back: -1.28 }
export const WHEEL = 0.32
const BASE = AXLES.front - AXLES.back

/** Metres a second: 50 km/h on asphalt, 30 on paving, and little on grass. */
export const TOP_SPEEDS = { street: 13.9, paved: 8.4, beside: 4 }
const REVERSE = 3.2
/** Metres a second, each second. */
const ACCELERATION = 5
const BRAKES = 9
const ROLLS = 1.6
/** Slowing down where the street ends. */
const SLOWING_OFF_ROAD = 7
/** The most the wheels turn, standing still. Fast cars steer less. */
export const MAX_WHEEL_ANGLE = 0.52
const CALM = 5
/** How much speed it loses along a wall. */
const SPEED_LOST_ON_WALL = 2.5
/** How quickly the wheel follows the hands, and goes back by itself. */
const STEERING_SPEED = { turns: 4.5, returns: 7 }
/** So short that it never jumps over a lamp post. */
const MAX_STEP_M = 0.25
/**
 * What gets it past a corner that it scrapes along: turning a little, in
 * radians, and sliding aside, as a share of how far it goes.
 */
const SCRAPE_CORRECTIONS = [
  [0.03, 0],
  [-0.03, 0],
  [0, 0.7],
  [0, -0.7],
  [0.03, 0.7],
  [-0.03, -0.7],
  [-0.03, 0.7],
  [0.03, -0.7],
] as const

/**
 * How it gets round a corner that is right in front of it, as long as the hands
 * steer away from that: metres aside each second, and radians.
 */
const CORNER_CORRECTIONS = { aside: 0.9, turns: 0.35 }
/** Faster than this, in metres a second, it is a crash. */
const CRASHES_FROM_SPEED = 1

const towards = (value: number, goal: number, most: number) =>
  value < goal ? Math.min(goal, value + most) : Math.max(goal, value - most)

/** A point beside the middle of the car: `left` of it, and `ahead`. */
export function fromCar(
  { x, z, turn }: Pose,
  left: number,
  ahead: number,
): { x: number; z: number } {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  return { x: x + cos * left + sin * ahead, z: z - sin * left + cos * ahead }
}

/** Whoever looks whether a place is free keeps this much room themselves. */
const ROOM_KEPT_M = 0.3
/** Close enough together that no corner pokes in between two of them. */
const evenly = (gaps: number) =>
  Array.from({ length: gaps + 1 }, (_, i) => (i / gaps) * 2 - 1)
const BODY = evenly(12).flatMap((ahead) =>
  (Math.abs(ahead) === 1 ? evenly(4) : evenly(2)).map(
    (left) =>
      [
        left * (HALF_CAR.wide - ROOM_KEPT_M),
        ahead * (HALF_CAR.long - ROOM_KEPT_M),
      ] as const,
  ),
)
const hitsAt = (car: Pose, blocked: (x: number, z: number) => boolean) =>
  BODY.filter(([left, ahead]) => {
    const { x, z } = fromCar(car, left, ahead)
    return blocked(x, z)
  }).length

/** The nearest place where the car touches nothing, facing as it does. */
function freed(car: Pose, blocked: (x: number, z: number) => boolean) {
  for (let far = 0.05; far < 8; far *= 1.25)
    for (let step = 0; step < 16; step++) {
      const angle = car.turn + (step / 8) * Math.PI
      const at = {
        x: car.x + Math.sin(angle) * far,
        z: car.z + Math.cos(angle) * far,
        turn: car.turn,
      }
      if (hitsAt(at, blocked) === 0) return at
    }
  return null
}

/** Rolls along on its back wheels, with the front ones showing the way. */
function rolled(car: Moving, metres: number): Pose {
  const back = fromCar(car, 0, AXLES.back)
  // Turning goes to the left, and the wheel to the right.
  const turn = car.turn - (metres / BASE) * Math.tan(car.steer)
  const x = back.x + Math.sin(car.turn) * metres
  const z = back.z + Math.cos(car.turn) * metres
  return { ...fromCar({ x, z, turn }, 0, -AXLES.back), turn }
}

/** Moves the car for one frame. Says how hard it hit something, or 0. */
export function drive(
  car: Moving,
  { gas, wheel }: Hands,
  {
    limit,
    stop,
    blocked,
  }: {
    /** How fast it can go where it is. */
    limit: number
    /** Somebody is in the way. */
    stop: boolean
    blocked: (x: number, z: number) => boolean
  },
  seconds: number,
): number {
  const lock = MAX_WHEEL_ANGLE / (1 + (car.speed / CALM) ** 2)
  const grip = wheel === 0 ? STEERING_SPEED.returns : STEERING_SPEED.turns
  car.steer += (wheel * lock - car.steer) * (1 - Math.exp(-grip * seconds))
  const { speed } = car
  const against = gas * speed < 0
  if (stop || against) car.speed = towards(speed, 0, BRAKES * seconds)
  else if (gas > 0)
    car.speed = towards(
      speed,
      limit,
      (speed > limit
        ? SLOWING_OFF_ROAD
        : ACCELERATION * (1.15 - speed / limit)) * seconds,
    )
  else if (gas < 0)
    car.speed = towards(speed, -REVERSE, ACCELERATION * 0.6 * seconds)
  else
    car.speed = towards(
      speed,
      0,
      (speed > limit ? SLOWING_OFF_ROAD : ROLLS) * seconds,
    )

  const distance = car.speed * seconds
  const steps = Math.ceil(Math.abs(distance) / MAX_STEP_M)
  let hits = hitsAt(car, blocked)
  // Something was put down on top of the car while nobody sat in it.
  if (hits > 0 && steps > 0) {
    const place = freed(car, blocked)
    if (place) {
      Object.assign(car, place)
      hits = 0
    }
  }
  function nudge() {
    if (gas === 0 || wheel === 0) return
    const aside = (-wheel * CORNER_CORRECTIONS.aside * seconds) / steps
    // A corner that turns comes forward, so it needs a little room for that.
    const back = -Math.sign(gas) * Math.abs(aside) * 0.4
    const turn =
      (-wheel * Math.sign(gas) * CORNER_CORRECTIONS.turns * seconds) / steps
    const past = [car.turn + turn, car.turn]
      .map((way) => ({ ...fromCar(car, aside, back), turn: way }))
      .find((way) => hitsAt(way, blocked) <= hits)
    if (past) Object.assign(car, past)
  }
  for (let i = 0; i < steps; i++) {
    const metres = distance / steps
    // Hardly moving, it must not turn against the hands.
    const scraping =
      Math.abs(car.speed) < CRASHES_FROM_SPEED
        ? SCRAPE_CORRECTIONS.filter(([turn]) => turn * wheel * gas <= 0)
        : SCRAPE_CORRECTIONS
    // Straight on, if there is no room to turn.
    const ways = [car.steer, 0].flatMap((steer) => {
      const way = rolled({ ...car, steer }, metres)
      return [
        way,
        ...scraping.map(([turn, slide]) => ({
          ...fromCar(way, slide * metres, 0),
          turn: way.turn + turn,
        })),
      ]
    })
    const free = ways.find((way) => {
      const there = hitsAt(way, blocked)
      if (there > hits) return false
      hits = there
      return true
    })
    if (!free) {
      const hard = Math.abs(car.speed)
      // It springs back a little, or stays where it is.
      car.speed = hard > 2 ? -car.speed * 0.12 : 0
      if (hard < CRASHES_FROM_SPEED) nudge()
      return hard
    }
    Object.assign(car, free)
    if (free === ways[0]) continue
    // Along a wall costs speed.
    car.speed *= Math.exp((-SPEED_LOST_ON_WALL * seconds) / steps)
    if (Math.abs(car.speed) < CRASHES_FROM_SPEED) nudge()
  }
  return 0
}

/** Half the width of the way that has to be free of people. */
const BRAKING_LANE_HALF = HALF_CAR.wide + 0.45
/** Whether the car has to brake for somebody. */
export const mustStopFor = (
  car: Moving,
  people: ReadonlyArray<{ x: number; z: number }>,
  gas: number,
) => {
  const way = Math.sign(car.speed || gas)
  const reach =
    HALF_CAR.long +
    1 +
    car.speed ** 2 / (2 * BRAKES) +
    Math.abs(car.speed) * 0.1
  return (
    way !== 0 &&
    people.some((one) => {
      const [dx, dz] = [one.x - car.x, one.z - car.z]
      const ahead = (dx * Math.sin(car.turn) + dz * Math.cos(car.turn)) * way
      const aside = dx * Math.cos(car.turn) - dz * Math.sin(car.turn)
      // Whoever stands beside it is not in the way.
      return (
        ahead > HALF_CAR.long &&
        ahead < reach &&
        Math.abs(aside) < BRAKING_LANE_HALF
      )
    })
  )
}
