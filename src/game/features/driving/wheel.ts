import { Vector3 } from 'three'
import type { Parking } from '../../../../convex/lib/driving'
import { fromCar } from './drive'
import { swayed } from './sway'
import type { Sway } from './sway'

/** The steering wheel, in metres from the middle of the car. */
export const STEERING = {
  left: 0.36,
  up: 0.88,
  ahead: 0.33,
  /** How far it leans back, in radians. */
  tilt: 0.5,
  radius: 0.18,
}
/** How far it goes round for every radian of the front wheels. */
const STEERING_RATIO = 3.2
export const wheelTurn = (steer: number) => steer * STEERING_RATIO
/** The hands go along until here, and then let the rim slide through. */
const HANDS_TURN_UP_TO = 0.85
/** Where they hold it: a little above the middle, in radians. */
const HANDS_ABOVE_MIDDLE = 0.3

export type Grips = Record<
  'L' | 'R',
  { at: Vector3; out: Vector3; fingers: Vector3; reach: number }
>
const newGrip = () => ({
  at: new Vector3(),
  out: new Vector3(),
  fingers: new Vector3(),
  reach: 1,
})

/** Where the hands of whoever drives are on the rim, in the world. */
export function gripOn(car: Parking, sway: Sway, steer: number): Grips {
  const { left, up, ahead, tilt, radius } = STEERING
  const angle = Math.max(
    -HANDS_TURN_UP_TO,
    Math.min(HANDS_TURN_UP_TO, wheelTurn(steer)),
  )
  /** From the plane of the wheel, with `off` towards the driver. */
  const place = (x: number, y: number, off: number) =>
    [
      left + x,
      up + y * Math.cos(tilt) + off * Math.sin(tilt),
      ahead + y * Math.sin(tilt) - off * Math.cos(tilt),
    ] as const
  const inWorld = (into: Vector3, at: readonly [number, number, number]) => {
    const [aside, high, front] = swayed(sway, at)
    const { x, z } = fromCar(car, aside, front)
    return into.set(x, high, z)
  }
  const grips = { L: newGrip(), R: newGrip() }
  for (const side of ['L', 'R'] as const) {
    const at =
      side === 'L'
        ? angle + HANDS_ABOVE_MIDDLE
        : Math.PI + angle - HANDS_ABOVE_MIDDLE
    const [x, y] = [Math.cos(at), Math.sin(at)]
    const { [side]: grip } = grips
    inWorld(grip.at, place(x * radius, y * radius, 0.02))
    inWorld(grip.out, place(x * radius, y * radius, 1.02)).sub(grip.at)
    // Around the rim, and over the top of it.
    const way = side === 'L' ? 1 : -1
    inWorld(
      grip.fingers,
      place(
        x * radius - y * way - x * 0.5,
        y * radius + x * way - y * 0.5,
        0.02,
      ),
    ).sub(grip.at)
  }
  return grips
}

/** What they look at: far along the way that the front wheels point. */
export function wayAhead(car: Parking, steer: number, into = new Vector3()) {
  const { x, z } = fromCar(car, -Math.sin(steer * 1.4) * 14, 14)
  return into.set(x, 1, z)
}
