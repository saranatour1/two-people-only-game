import type { Parking } from '../../../../convex/lib/driving'
import { START } from '../../../../convex/lib/driving'
import { CAR } from '../../outdoors/obstacles'
import type { Obstacle } from '../../outdoors/obstacles'
import type { Neighbour } from '../../world/stage'
import { mover } from '../../world/walker'
import { fromCar } from './drive'
import type { Moving } from './drive'
import { newSeen } from './seen'
import { newSway, swayed } from './sway'
import type { Sway } from './sway'
import { newTrail } from './trail'
import { gripOn, wayAhead } from './wheel'

/** The two seats, by the move that somebody on them makes. */
export type SeatId = 'drive' | 'ride'
/** In metres from the middle of the car. The wheel is on the left. */
const SEATS = {
  drive: { left: 0.36, ahead: -0.16 },
  ride: { left: -0.36, ahead: -0.16 },
}
/** How far they sit above the floor of a room, on seats made for a car. */
const SEAT_HEIGHT = 0.12

export const isSeat = (id: string | undefined): id is SeatId =>
  id !== undefined && Object.hasOwn(SEATS, id)

/** The car while you drive it yourself. It changes every frame, so not state. */
export const own: Moving = { ...START, speed: 0, steer: 0 }
/** The car at all other times: parked, or with your partner at the wheel. */
export const seen = newSeen(START)
/** Where your partner is this very frame. Set by use-driving. */
export const partner: { now: () => Neighbour['spot'] | null } = {
  now: () => null,
}
const partnerDrives = () => {
  const spot = partner.now()
  return spot?.place === 'town' && spot.gesture?.id === 'drive' ? spot : null
}

/**
 * The time of this frame. Whoever asks a little later still gets the same, or
 * people would tremble in their seats.
 */
export const frameTime = () => Number(document.timeline.currentTime ?? 0)

/** What moves on a car besides the car. The scene that draws it changes this. */
export type Body = { steer: number; sway: Sway }
const newBody = (): Body => ({ steer: 0, sway: newSway() })
const body = newBody()
export type Car = Parking & { speed: number; body: Body }

/** Where the car is on your screen, in this frame. */
export function carNow(): Car {
  const { x, z, turn, speed } =
    mover.doing?.id === 'drive' ? own : seen.at(frameTime(), partnerDrives)
  return { x, z, turn, speed, body }
}

/** The cars of other flats of the building, while somebody is in them. */
const others = new Map<
  string,
  { trail: ReturnType<typeof newTrail>; body: Body }
>()
/** Neighbours are called after their flat, and which of the two they are. */
const flatOf = (neighbour: string) => neighbour.split('-')[0]
export function carOf(neighbour: string): Car {
  const car = others.get(flatOf(neighbour))
  return car ? { ...car.trail.at(frameTime()), body: car.body } : carNow()
}

/**
 * Hears where the neighbours are, and says who of them has a car around them.
 * One for each car: the driver, or a passenger who waits for one.
 */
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
  for (const [flat, { spot }] of cars) {
    const car = others.get(flat)
    if (car) car.trail.push(spot, performance.now())
    else others.set(flat, { trail: newTrail(spot), body: newBody() })
  }
  return [...cars.values()].map(({ id }) => id)
}

/** What the cars are to someone on foot. Nobody bumps into theirs from inside. */
export function bodywork(): Array<Obstacle> {
  const cars: Array<Parking> = [...others.values()].map(({ trail }) =>
    trail.at(frameTime()),
  )
  if (!isSeat(mover.doing?.id)) cars.push(carNow())
  return cars.map(({ x, z, turn }) => ({ x, z, turn, ...CAR }))
}

/** Where someone in the car is, or nothing if they are not in it. */
export function seated(id: string | undefined, car = carNow()) {
  if (!isSeat(id)) return null
  const { left, ahead } = SEATS[id]
  const { steer, sway } = car.body
  // They lean with the car, around the middle of it and not around themselves.
  const [aside, up, front] = swayed(sway, [left, 0, ahead])
  return {
    ...fromCar(car, aside, front),
    turn: car.turn,
    floor: up,
    lean: sway,
    speed: 0,
    seat: { y: SEAT_HEIGHT, pose: 'sit' as const },
    ...(id === 'drive' && {
      grips: gripOn(car, sway, steer),
      sees: wayAhead(car, steer),
    }),
  }
}

/** Beside a door, or wherever else there is room to get out. */
export function doorstep(
  seat: SeatId,
  isFree: (x: number, z: number) => boolean,
): Parking | null {
  const car = carNow()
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
