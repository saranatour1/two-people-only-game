import { COLOURS, colourOf } from '../../../../convex/lib/racing'
import type { Colour } from '../../../../convex/lib/racing'
import type { Parking as Pose } from '../../../../convex/lib/driving'
import { frameTime } from '../../clock'
import { HALF_CAR, loose } from '../../outdoors/obstacles'
import type { Neighbour } from '../../world/stage'
import { mover } from '../../world/walker'
import { newBody, sittingIn } from '../driving/car'
import type { Body, Car } from '../driving/car'
import type { Moving } from '../driving/drive'
import { newSeen } from '../driving/seen'
import { GRID, LOT } from './course'

type Now = () => Neighbour['spot'] | null
type Racer = { now: Now; seen: ReturnType<typeof newSeen>; body: Body }

export const own: Moving = { ...GRID.red, speed: 0, steer: 0 }
const ownBody = newBody()
const racers = new Map<string, Racer>()

export const inTown = (spot: Neighbour['spot'] | null | undefined) =>
  spot?.place === 'town' ? colourOf(spot.gesture?.id) : null

export function followRacers(
  others: ReadonlyArray<{ id: string; spot: Neighbour['spot']; now: Now }>,
): Array<{ id: string; colour: Colour }> {
  const racing = others.flatMap(({ id, spot, now }) => {
    const colour = inTown(spot)
    return colour ? [{ id, spot, now, colour }] : []
  })
  for (const id of racers.keys())
    if (!racing.some((one) => one.id === id)) racers.delete(id)
  for (const { id, spot, now } of racing) {
    const racer = racers.get(id)
    if (racer) racer.now = now
    else racers.set(id, { now, seen: newSeen(spot), body: newBody() })
  }
  return racing.map(({ id, colour }) => ({ id, colour }))
}

export function carOfRacer(who: string): Car | null {
  if (who === 'you') return { ...own, body: ownBody }
  const racer = racers.get(who)
  if (!racer) return null
  const { now, seen, body } = racer
  const driven = () => {
    const spot = now()
    return spot && inTown(spot) ? spot : null
  }
  return { ...seen.at(frameTime(), driven), body }
}

export function racing(who: string, move: string | undefined) {
  if (!colourOf(move)) return null
  const car = carOfRacer(who)
  return car && sittingIn(car, 'drive')
}

const lotBodies: Record<Colour, Body> = { red: newBody(), blue: newBody() }
export const carInLot = (colour: Colour): Car => ({
  ...LOT[colour],
  speed: 0,
  body: lotBodies[colour],
})

const partnersColour = () => inTown(racers.get('partner')?.now())
export const inLot = (): Array<Colour> =>
  COLOURS.filter(
    (colour) =>
      colour !== colourOf(mover.doing?.id) && colour !== partnersColour(),
  )

/** Strangers start from the same grid as you, so their race cars only stop you outside a race. */
const solidRacers = (): Array<Pose> =>
  [...racers].flatMap(([who, { now }]) => {
    const isSolid = who === 'partner' || !colourOf(mover.doing?.id)
    const car = isSolid && inTown(now()) ? carOfRacer(who) : null
    return car ? [car] : []
  })

loose.add(() =>
  [...inLot().map((colour) => LOT[colour]), ...solidRacers()].map(
    ({ x, z, turn }): Pose & typeof HALF_CAR => ({ x, z, turn, ...HALF_CAR }),
  ),
)
