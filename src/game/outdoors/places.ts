import { SHIFTS } from '../../../convex/lib/catalog.ts'
import type { ShiftId } from '../../../convex/lib/catalog.ts'
import { inPark } from '../features/heidepark/layout.ts'
import { OUTSIDE } from '../features/offices/places.ts'

export type Stand = { x: number; z: number; turn: number }

const SOUTH = 0
const EAST = Math.PI / 2

/** Your front door is on Marktstraße. */
export const FRONT_DOOR = { x: 26.6, z: 57.5 }

/**
 * Windows that the game draws itself, on the first floor above your door: your own
 * living room, and grandma's bay. The house leaves its own out there.
 */
export const LIVING_ROOM_WINDOW = { x: 27.17, y: 4.55, z: 58.9, turn: -1.386 }

/** `y` is how high the label hangs on the map, above others at the same place. */
export const JOBS: Record<ShiftId, { x: number; z: number; y: number }> = {
  flyers: { x: -13.5, z: -14, y: 13 },
  // On the platform, clear of the other labels at the station.
  luggage: { x: -556, z: 262, y: 13 },
  // Beside the counter of Spieß & Töchter.
  spit: { x: -29.9, z: 32.7, y: 22 },
  // Clear of the entrance, or it would hide the way in, and of the parked cars.
  shelves: { x: -319.5, z: 226.3, y: 20 },
  cafe: { x: -34, z: 55.5, y: 13 },
  guard: { x: -114.5, z: -183, y: 26 },
  night: { x: 47.5, z: 37.5, y: 13 },
}

/**
 * Where a shift is done, and where you are when it is over. The jobs from the
 * Agentur für Arbeit have no place of their own, and end in front of it.
 */
export const jobAt = (shift: { name: string }): Stand => {
  const job = SHIFTS.find(({ name }) => name === shift.name)
  return job ? { x: JOBS[job.id].x, z: JOBS[job.id].z, turn: 0 } : OUTSIDE.work
}

/** Where you stand on the pavement in front of your door. */
export const homeStep = (outfit: 0 | 1): Stand => ({
  x: outfit ? 23.4 : 24.3,
  z: 57.4,
  turn: Math.PI,
})

/** The sign on the supermarket. */
export const SUPERMARKET_NAME = 'Rewee'

/** Real places in Soltau, and where you arrive when you go there. */
export const SIGHTS = [
  {
    id: 'museum',
    name: 'Spielmuseum',
    x: -103,
    z: -151,
    y: 17,
    stand: { x: -112, z: -177, turn: 0.54 },
  },
  {
    id: 'station',
    name: 'Station',
    x: -575,
    z: 243,
    y: 14,
    stand: { x: -590, z: 259, turn: EAST + 0.52 },
  },
  {
    id: 'market',
    // Not its made-up name, which nobody would look for.
    name: 'Supermarket',
    x: -335,
    z: 240,
    y: 11,
    stand: { x: -334, z: 209, turn: SOUTH },
  },
] as const satisfies ReadonlyArray<{
  id: string
  name: string
  x: number
  z: number
  y: number
  stand: Stand
}>

/** Further out: only seen on the map. */
export const PLACES_ONLY_ON_MAP = [
  { name: 'Soltau Therme', x: 87, z: -696 },
  { name: 'Heide Park', x: 2330, z: -4430 },
  { name: 'Designer Outlet', x: 5768, z: 295 },
  { name: 'Golfpark', x: -386, z: 2958 },
  { name: 'Breidings Garten', x: 183, z: 887 },
] as const

/** How far you can walk in town. */
export const WALKING_LIMITS = { minX: -650, maxX: 105, minZ: -212, maxZ: 292 }
/** Whether you can get there on foot, in town or in the Heide Park. */
export const isWithin = (x: number, z: number, room = 0) =>
  (x > WALKING_LIMITS.minX - room &&
    x < WALKING_LIMITS.maxX + room &&
    z > WALKING_LIMITS.minZ - room &&
    z < WALKING_LIMITS.maxZ + room) ||
  inPark({ x, z }, room)
