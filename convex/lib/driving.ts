import { v } from 'convex/values'

export const parkingValidator = v.object({
  x: v.number(),
  z: v.number(),
  turn: v.number(),
})
export type Parking = typeof parkingValidator.type

export const home = v.object({
  parked: v.optional(parkingValidator),
  driver: v.optional(v.object({ id: v.id('users'), since: v.number() })),
})

export const FIRST_PARKING: Parking = { x: 77.2, z: 123.55, turn: 1.47 }

export const CAR_DOOR_REACH_M = 5

const BROWSER_REPORTS_WITHIN_MS = 3_000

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

const EDGE_OF_TOWN_M = 2_000
export const isInTown = ({ x, z, turn }: Parking) =>
  Math.abs(x) < EDGE_OF_TOWN_M &&
  Math.abs(z) < EDGE_OF_TOWN_M &&
  Number.isFinite(turn)
