import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import { GAME_DAY, GAME_HOUR } from './clock.ts'
import { parkingValidator } from './driving.ts'
import type { Parking } from './driving.ts'

export const BRAND = 'Husch'

export const KINDS = {
  'e-bike': { name: 'E-bike' },
  'e-scooter': { name: 'E-scooter' },
  bike: { name: 'Bike' },
} as const
export type Kind = keyof typeof KINDS
export function kindOf(move: string | undefined): Kind | null {
  const kind = move?.split('+')[0]
  return kind !== undefined && Object.hasOwn(KINDS, kind)
    ? (kind as Kind)
    : null
}

export const PER_HOUR = 1
export const MOST = 10

export const STANDS = [
  { id: 'home', x: 16.6, z: 54, turn: 1.57 },
  { id: 'square', x: -34, z: 59, turn: 4.71 },
  { id: 'river', x: 69, z: 115, turn: 4.71 },
  { id: 'museum', x: -106, z: -178, turn: 5.76 },
  { id: 'market', x: -332, z: 208.3, turn: 0 },
  { id: 'station', x: -611, z: 243.5, turn: -0.27 },
] as const
export type Stand = (typeof STANDS)[number]

const SLOTS: ReadonlyArray<{ kind: Kind; left: number }> = [
  { kind: 'e-bike', left: 1.2 },
  { kind: 'e-bike', left: 0.4 },
  { kind: 'e-scooter', left: -0.35 },
  { kind: 'e-scooter', left: -1.05 },
]

export type Vehicle = Parking & { id: string; kind: Kind }
export const FLEET: ReadonlyArray<Vehicle> = STANDS.flatMap(
  ({ id, x, z, turn }) =>
    SLOTS.map(({ kind, left }, slot) => ({
      id: `${id}-${slot}`,
      kind,
      x: x + Math.cos(turn) * left,
      z: z - Math.sin(turn) * left,
      turn,
    })),
)

export const OWN_BIKE: Vehicle = {
  id: 'own',
  kind: 'bike',
  x: 25.7,
  z: 53.4,
  turn: 0,
}
export const isOwn = (id: string) => id === OWN_BIKE.id
export const findVehicle = (id: string) =>
  isOwn(id) ? OWN_BIKE : FLEET.find((one) => one.id === id)

const rideValidator = v.object({ id: v.string(), since: v.number() })
type Ride = Infer<typeof rideValidator>
export const stateValidator = v.object({
  parked: v.record(
    v.string(),
    v.object({ ...parkingValidator.fields, at: v.number() }),
  ),
  rides: v.record(v.id('users'), rideValidator),
})
export type State = Infer<typeof stateValidator>
export const home = stateValidator
export const NOTHING: State = { parked: {}, rides: {} }
export const keeps = v.object({})

const COLLECTED_MS = GAME_DAY

const isTaken = ({ rides }: State, id: string) =>
  Object.values(rides).some((ride) => ride.id === id)

export function placeOf(state: State, one: Vehicle, now: number): Vehicle {
  const left = state.parked[one.id]
  if (!left || (now - left.at > COLLECTED_MS && !isTaken(state, one.id)))
    return one
  const { x, z, turn } = left
  return { ...one, x, z, turn }
}

const AT_RACK_M = 1
export function isAtRack(state: State, now: number) {
  if (isTaken(state, OWN_BIKE.id)) return false
  const { x, z } = placeOf(state, OWN_BIKE, now)
  return Math.hypot(x - OWN_BIKE.x, z - OWN_BIKE.z) < AT_RACK_M
}

export const swept = (state: State, now: number): State['parked'] =>
  Object.fromEntries(
    Object.entries(state.parked).filter(
      ([id, { at }]) => now - at <= COLLECTED_MS || isTaken(state, id),
    ),
  )

export const costOf = (since: number, now: number) =>
  Math.min(MOST, Math.max(1, Math.ceil((now - since) / GAME_HOUR)) * PER_HOUR)

export const BAD_SPOTS = {
  street: { where: 'in the road', fine: 15 },
  grass: { where: 'on the grass', fine: 10 },
} as const
export type BadSpot = keyof typeof BAD_SPOTS
export const badSpotValidator = v.union(v.literal('street'), v.literal('grass'))

const ROW = 2.5
export const isInRow = ({ x, z }: { x: number; z: number }) =>
  STANDS.some((stand) => Math.hypot(stand.x - x, stand.z - z) < ROW)

export const REACH = 4

const SETTLES_MS = 3_000
type Rider = {
  online?: boolean
  spot?: { place: string; gesture?: { id: string } }
}
export function isRiding({ online, spot }: Rider, since: number, now: number) {
  if (!online || spot?.place !== 'town') return false
  return kindOf(spot.gesture?.id) !== null || now - since < SETTLES_MS
}

export const isTheirs = ({ id, since }: Ride, rider: Rider, now: number) =>
  isOwn(id) ? isRiding(rider, since, now) : Boolean(rider.online)

export const isOwnRidden = (
  { rides }: State,
  residents: ReadonlyArray<Rider & { _id: Id<'users'> }>,
  now: number,
) =>
  residents.some((one) => {
    const ride = rides[one._id]
    return ride && isOwn(ride.id) && isRiding(one, ride.since, now)
  })

export function atRack({ parked, rides }: State): State {
  const { [OWN_BIKE.id]: _, ...others } = parked
  return {
    parked: others,
    rides: Object.fromEntries(
      Object.entries(rides).filter(([, { id }]) => !isOwn(id)),
    ),
  }
}
