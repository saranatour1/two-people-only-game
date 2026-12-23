import type { Parking as Pose } from '../../../../convex/lib/driving'
import { CAR } from '../../outdoors/obstacles.ts'

/** A car on the move. Metres a second, and radians that the front wheels turn. */
export type Moving = Pose & { speed: number; steer: number }
/** From -1 to 1: `gas` forwards, `wheel` to the right. */
export type Hands = { gas: number; wheel: number }

/** How far the axles are from the middle, and how large the wheels are. */
export const AXLES = { front: 1.32, back: -1.28 }
export const WHEEL = 0.32
const BASE = AXLES.front - AXLES.back

/** Metres a second: 50 km/h on the street, and hardly more than a run beside it. */
export const FASTEST = { street: 13.9, beside: 4 }
const REVERSE = 3.2
/** Metres a second, each second. */
const GAS = 4.2
const BRAKES = 9
const ROLLS = 1.6
/** Slowing down where the street ends. */
const DRAG = 7
/** The most the wheels turn, standing still. Fast cars steer less. */
const LOCK = 0.6
const CALM = 5
/** How much speed it loses along a wall. */
const SCRAPES = 2.5
/** How quickly the wheel follows the hands. */
const GRIP = 7
/** So short that it never jumps over a lamp post. */
const STEP = 0.25
/**
 * What gets it past a corner that it scrapes along: turning a little, in
 * radians, and sliding aside, as a share of how far it goes.
 */
const SCRAPING = [
  [0.03, 0],
  [-0.03, 0],
  [0, 0.7],
  [0, -0.7],
  [0.03, 0.7],
  [-0.03, -0.7],
  [-0.03, 0.7],
  [0.03, -0.7],
] as const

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
const ROOM = 0.3
/** Close enough together that no corner pokes in between two of them. */
const evenly = (gaps: number) =>
  Array.from({ length: gaps + 1 }, (_, i) => (i / gaps) * 2 - 1)
const BODY = evenly(12).flatMap((ahead) =>
  (Math.abs(ahead) === 1 ? evenly(4) : evenly(2)).map(
    (left) => [left * (CAR.wide - ROOM), ahead * (CAR.long - ROOM)] as const,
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
  const lock = LOCK / (1 + (car.speed / CALM) ** 2)
  car.steer += (wheel * lock - car.steer) * (1 - Math.exp(-GRIP * seconds))
  const { speed } = car
  const against = gas * speed < 0
  if (stop || against) car.speed = towards(speed, 0, BRAKES * seconds)
  else if (gas > 0)
    car.speed = towards(
      speed,
      limit,
      (speed > limit ? DRAG : GAS * (1.15 - speed / limit)) * seconds,
    )
  else if (gas < 0) car.speed = towards(speed, -REVERSE, GAS * 0.6 * seconds)
  else car.speed = towards(speed, 0, (speed > limit ? DRAG : ROLLS) * seconds)

  const distance = car.speed * seconds
  const steps = Math.ceil(Math.abs(distance) / STEP)
  let hits = hitsAt(car, blocked)
  // Something was put down on top of the car while nobody sat in it.
  if (hits > 0 && steps > 0) {
    const place = freed(car, blocked)
    if (place) {
      Object.assign(car, place)
      hits = 0
    }
  }
  for (let i = 0; i < steps; i++) {
    const metres = distance / steps
    // Straight on, if there is no room to turn.
    const ways = [car.steer, 0].flatMap((steer) => {
      const way = rolled({ ...car, steer }, metres)
      return [
        way,
        ...SCRAPING.map(([turn, slide]) => ({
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
      return hard
    }
    // Along a wall costs speed.
    if (free !== ways[0]) car.speed *= Math.exp((-SCRAPES * seconds) / steps)
    Object.assign(car, free)
  }
  return 0
}

/** Half the width of the way that has to be free of people. */
const LANE = CAR.wide + 0.45
/** Whether the car has to brake for somebody. */
export const mustStopFor = (
  car: Moving,
  people: ReadonlyArray<{ x: number; z: number }>,
  gas: number,
) => {
  const way = Math.sign(car.speed || gas)
  const reach =
    CAR.long + 1 + car.speed ** 2 / (2 * BRAKES) + Math.abs(car.speed) * 0.1
  return (
    way !== 0 &&
    people.some((one) => {
      const [dx, dz] = [one.x - car.x, one.z - car.z]
      const ahead = (dx * Math.sin(car.turn) + dz * Math.cos(car.turn)) * way
      const aside = dx * Math.cos(car.turn) - dz * Math.sin(car.turn)
      // Whoever stands beside it is not in the way.
      return ahead > CAR.long && ahead < reach && Math.abs(aside) < LANE
    })
  )
}
