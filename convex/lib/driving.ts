import { v } from 'convex/values'

/** Where the car stands and which way its nose points, from its middle. */
export const parkingValidator = v.object({
  x: v.number(),
  z: v.number(),
  turn: v.number(),
})
export type Parking = typeof parkingValidator.type

export const home = v.object({
  /** Missing until somebody drives it for the first time. */
  parked: v.optional(parkingValidator),
  /** Whoever took the wheel last, unless they have left it again. */
  driver: v.optional(v.object({ id: v.id('users'), since: v.number() })),
})

/** Grandma left it in the car park by the Böhme, around the corner. */
export const FIRST_PARKING: Parking = { x: 77.2, z: 123.55, turn: 1.47 }

/** How far from its middle somebody can be and still get in, in metres. */
export const CAR_DOOR_REACH_M = 5

/** Until then their browser may not have said yet that they are driving. */
const BROWSER_REPORTS_WITHIN_MS = 3_000

/** Someone who closed the game or went elsewhere does not keep the car. */
export function isAtWheel(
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
  return spot.gesture?.id === 'drive' || now - since < BROWSER_REPORTS_WITHIN_MS
}

/** Town is a few hundred metres wide, so anything further is not a place in it. */
const EDGE_OF_TOWN_M = 2_000
export const isInTown = ({ x, z, turn }: Parking) =>
  Math.abs(x) < EDGE_OF_TOWN_M &&
  Math.abs(z) < EDGE_OF_TOWN_M &&
  Number.isFinite(turn)
