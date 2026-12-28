import type { Parking } from '../../../../convex/lib/driving'
import { FIRST_PARKING } from '../../../../convex/lib/driving'
import { HALF_CAR } from '../../outdoors/obstacles'
import type { Obstacle } from '../../outdoors/obstacles'
import type { Neighbour } from '../../world/stage'
import { colourOf } from '../../../../convex/lib/racing'
import { frameTime } from '../../clock'
import { mover } from '../../world/walker'
import { fromCar } from './drive'
import type { Moving } from './drive'
import { newSeen } from './seen'
import { newSway, swayed } from './sway'
import type { Sway } from './sway'
import { gripOn, wayAhead } from './wheel'

export type SeatId = 'drive' | 'ride'
const SEATS = {
  drive: { left: 0.36, ahead: -0.16 },
  ride: { left: -0.36, ahead: -0.16 },
}
const SEAT_ABOVE_FLOOR_M = 0.24

export const isSeat = (id: string | undefined): id is SeatId =>
  id !== undefined && Object.hasOwn(SEATS, id)
export const isInCar = (id: string | undefined) =>
  isSeat(id) || colourOf(id) !== null

export const own: Moving = { ...FIRST_PARKING, speed: 0, steer: 0 }
export const seen = newSeen(FIRST_PARKING)
export const partner: { now: () => Neighbour['spot'] | null } = {
  now: () => null,
}
const partnerDrives = () => {
  const spot = partner.now()
  return spot?.place === 'town' && spot.gesture?.id === 'drive' ? spot : null
}

export type Body = { steer: number; sway: Sway }
export const newBody = (): Body => ({ steer: 0, sway: newSway() })
const body = newBody()
export type Car = Parking & {
  speed: number
  steer?: number
  brakes?: boolean
  honks?: number
  body: Body
}

export function carNow(): Car {
  if (mover.doing?.id !== 'drive')
    return {
      ...seen.at(frameTime(), partnerDrives),
      honks: partnerDrives()?.gesture?.count,
      body,
    }
  const { x, z, turn, speed, steer, brakes } = own
  return { x, z, turn, speed, steer, brakes, body }
}

const others = new Map<
  string,
  { one: Neighbour; seen: ReturnType<typeof newSeen>; body: Body }
>()
type Other = NonNullable<ReturnType<typeof others.get>>
const seenAt = ({ one, seen }: Other) =>
  seen.at(frameTime(), () => one.live?.() ?? one.spot)
const flatOf = (neighbour: string) => neighbour.split('-')[0]
export function carOf(neighbour: string): Car {
  const car = others.get(flatOf(neighbour))
  if (!car) return carNow()
  const { gesture } = car.one.live?.() ?? car.one.spot
  return {
    ...seenAt(car),
    honks: gesture?.id === 'drive' ? gesture.count : undefined,
    body: car.body,
  }
}

export function followOthers(
  neighbours: ReadonlyArray<Neighbour>,
): Array<string> {
  const cars = new Map<string, Neighbour>()
  for (const one of neighbours) {
    const id = one.spot.gesture?.id
    if (one.spot.place !== 'town' || !isSeat(id)) continue
    const flat = flatOf(one.id)
    if (id === 'drive' || !cars.has(flat)) cars.set(flat, one)
  }
  for (const flat of others.keys()) if (!cars.has(flat)) others.delete(flat)
  for (const [flat, one] of cars) {
    const car = others.get(flat)
    if (car) car.one = one
    else others.set(flat, { one, seen: newSeen(one.spot), body: newBody() })
  }
  return [...cars.values()].map(({ id }) => id)
}

export function bodywork(): Array<Obstacle> {
  const cars: Array<Parking> = [...others.values()].map(seenAt)
  if (!isSeat(mover.doing?.id)) cars.push(carNow())
  return cars.map(({ x, z, turn }) => ({ x, z, turn, ...HALF_CAR }))
}

export const seated = (id: string | undefined, car = carNow()) =>
  isSeat(id) ? sittingIn(car, id) : null

export function sittingIn(car: Car, id: SeatId) {
  const { left, ahead } = SEATS[id]
  const { steer, sway } = car.body
  const [aside, up, front] = swayed(sway, [left, 0, ahead])
  return {
    ...fromCar(car, aside, front),
    turn: car.turn,
    floor: up,
    lean: sway,
    speed: 0,
    seat: { y: SEAT_ABOVE_FLOOR_M, pose: 'sit' as const },
    ...(id === 'drive' && {
      grips: gripOn(car, sway, steer),
      sees: wayAhead(car, steer),
    }),
  }
}

export function doorstep(
  seat: SeatId,
  isFree: (x: number, z: number) => boolean,
  car: Parking = carNow(),
): Parking | null {
  const side = seat === 'drive' ? 1 : -1
  const spots = [
    [side * 1.3, 0],
    [side * 1.3, -1.2],
    [side * 1.3, 1.2],
    [-side * 1.3, 0],
    [-side * 1.3, -1.2],
    [side * 0.4, -2.6],
    [side * 0.4, 2.6],
  ].map(([left, ahead]) => fromCar(car, left, ahead))
  const free = spots.find(({ x, z }) => isFree(x, z))
  return free ? { ...free, turn: car.turn } : null
}
