import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_DAY } from './clock.ts'
import { parkingValidator } from './driving.ts'
import type { Parking } from './driving.ts'

/** The company whose bikes and scooters stand about in town. It is made up. */
export const BRAND = 'Husch'

/** What there is to rent. The names are also the moves of whoever rides one. */
export const KINDS = {
  'e-bike': { name: 'E-bike', unlock: 2 },
  'e-scooter': { name: 'E-scooter', unlock: 1 },
} as const
export type Kind = keyof typeof KINDS
export const isKind = (id: string | undefined): id is Kind =>
  id !== undefined && Object.hasOwn(KINDS, id)

/** Euros for every full minute, on top of unlocking. */
export const PER_MINUTE = 1
/** Whoever forgets to hand one back pays no more than this for the minutes. */
export const MOST = 10
/** Like the boss's calls, this is in real time: it is how long you ride. */
const MINUTE_MS = 60_000

/** From the middle of a row. Whoever stands in front of it looks against `turn`. */
export const STANDS = [
  { id: 'home', x: 16.6, z: 54, turn: 1.57 },
  { id: 'square', x: -34, z: 59, turn: 4.71 },
  { id: 'river', x: 69, z: 115, turn: 4.71 },
  { id: 'museum', x: -106, z: -178, turn: 5.76 },
  { id: 'market', x: -332, z: 208.3, turn: 0 },
  { id: 'station', x: -591, z: 262, turn: 2.62 },
] as const
export type Stand = (typeof STANDS)[number]

/** Two of each, so that both of you can take the same. From left to right. */
const SLOTS: ReadonlyArray<{ kind: Kind; left: number }> = [
  { kind: 'e-bike', left: 1.2 },
  { kind: 'e-bike', left: 0.4 },
  { kind: 'e-scooter', left: -0.35 },
  { kind: 'e-scooter', left: -1.05 },
]

export type Vehicle = Parking & { id: string; kind: Kind }
/** All of them where the company puts them. */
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
export const findVehicle = (id: string) => FLEET.find((one) => one.id === id)

const rideValidator = v.object({ id: v.string(), since: v.number() })
export const stateValidator = v.object({
  /** Those that somebody left elsewhere, and when, by their ids. */
  parked: v.record(
    v.string(),
    v.object({ ...parkingValidator.fields, at: v.number() }),
  ),
  /** Who has which one, and since when. */
  rides: v.record(v.id('users'), rideValidator),
})
export type State = Infer<typeof stateValidator>
export const home = stateValidator
export const NOTHING: State = { parked: {}, rides: {} }

/** After a day in the game, the company has put it back in its row. */
const COLLECTED_MS = GAME_DAY

const isTaken = ({ rides }: State, id: string) =>
  Object.values(rides).some((ride) => ride.id === id)

/** Where one of them stands, or was last seen while somebody has it. */
export function placeOf(state: State, one: Vehicle, now: number): Vehicle {
  const left = state.parked[one.id]
  if (!left || (now - left.at > COLLECTED_MS && !isTaken(state, one.id)))
    return one
  const { x, z, turn } = left
  return { ...one, x, z, turn }
}

/** Forgets those that are back in their row. */
export const swept = (state: State, now: number): State['parked'] =>
  Object.fromEntries(
    Object.entries(state.parked).filter(
      ([id, { at }]) => now - at <= COLLECTED_MS || isTaken(state, id),
    ),
  )

/** What the minutes cost so far. */
export const minutesCost = (since: number, now: number) =>
  Math.min(
    MOST,
    Math.max(0, Math.floor((now - since) / MINUTE_MS)) * PER_MINUTE,
  )

/** Where nobody may leave one, and what the company takes for it. */
export const BAD_SPOTS = {
  street: { where: 'in the road', fine: 15 },
  grass: { where: 'on the grass', fine: 10 },
} as const
export type BadSpot = keyof typeof BAD_SPOTS
export const badSpotValidator = v.union(v.literal('street'), v.literal('grass'))

/** From the middle of a row, in metres. Whatever stands there is where it belongs. */
const ROW = 2.5
export const isInRow = ({ x, z }: { x: number; z: number }) =>
  STANDS.some((stand) => Math.hypot(stand.x - x, stand.z - z) < ROW)

/** How far from one somebody can be and still unlock it, in metres. */
export const REACH = 4

/** Until then their browser may not have said yet that they are riding. */
const SETTLES_MS = 3_000
/** Someone who closed the game or went elsewhere does not keep it. */
export function isRiding(
  {
    online,
    spot,
  }: {
    online?: boolean
    spot?: { place: string; gesture?: { id: string } }
  },
  since: number,
  now: number,
) {
  if (!online || spot?.place !== 'town') return false
  return isKind(spot.gesture?.id) || now - since < SETTLES_MS
}
