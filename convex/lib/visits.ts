import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Feeling } from './care.ts'
import type { FoodId } from './kitchen.ts'

/**
 * Neighbours who come in. They ring, somebody who lives there lets them in, and
 * they look around, meet the pet and may eat something. A guest never becomes a
 * resident: whatever they do goes by the flat they live in. Shared by the server
 * and the client.
 */

const SECOND = 1_000

/** How long somebody waits at a door after ringing. */
export const WAITS_AT_DOOR_MS = 60 * SECOND
/** As many as fit on the rug. */
export const MAX_GUESTS = 4
/** The pet has to get over a stranger's hand before the next one. */
export const PET_GREETS_AGAIN_MS = 3 * SECOND

/** The middle of each front door on the landing, along the wall. */
export const doorX = (flat: number) => -3.7 + flat * 2.15
/** In front of the doors, and how far from there still counts as waiting. */
const DOORMAT_Z = -1.2
const AT_DOOR = 2.6

/** What a flat stores for this. Every field must be optional. */
export const home = v.object({
  /** Who rang last and would like to come in. */
  knock: v.optional(
    v.object({
      householdId: v.id('households'),
      flat: v.number(),
      at: v.number(),
    }),
  ),
  /** Who has been let in. Nobody else may see what happens inside. */
  guests: v.optional(
    v.array(
      v.object({
        userId: v.id('users'),
        householdId: v.id('households'),
        flat: v.number(),
      }),
    ),
  ),
  /** Where the people who live here rang last. */
  rang: v.optional(v.object({ flat: v.number(), at: v.number() })),
  /** Which flat each of them is visiting. */
  out: v.optional(
    v.record(
      v.id('users'),
      v.object({
        householdId: v.id('households'),
        flat: v.number(),
        at: v.number(),
      }),
    ),
  ),
})
export type Visits = Infer<typeof home>

/**
 * What a guest may help themselves to, out of the kitchen, and
 * what it does for them. Only what nobody has to cook.
 */
export const SNACKS = {
  cheese: { health: 4, energy: 6 },
  ham: { health: 4, energy: 6 },
  tomato: { health: 6, energy: 3 },
  apple: { health: 7, energy: 4 },
  carrot: { health: 7, energy: 2 },
  milk: { health: 4, energy: 4 },
  bread: { health: 3, energy: 8 },
} as const satisfies Partial<Record<FoodId, object>>
export type SnackId = keyof typeof SNACKS
export const SNACK_IDS = Object.keys(SNACKS) as Array<SnackId>
export const isSnack = (id: string): id is SnackId => Object.hasOwn(SNACKS, id)

/** Whether somebody who rang still stands there. */
export const isWaiting = (
  knock: { at: number } | null | undefined,
  now: number,
) => Boolean(knock) && now - knock!.at < WAITS_AT_DOOR_MS

type Spot = { place: string; x: number; z: number }
/** Whether somebody is in front of this door, to be let in. */
export const isAtDoor = (spot: Spot | null | undefined, flat: number) =>
  spot?.place === 'stairs' &&
  Math.hypot(spot.x - doorX(flat), spot.z - DOORMAT_Z) < AT_DOOR

export const isGuest = (visits: Visits | undefined, userId: string) =>
  visits?.guests?.some((guest) => guest.userId === userId) ?? false

/** How a pet takes to a stranger. Dogs love everybody, and cats do not. */
export function petGreetsStranger(
  species: string,
  random: () => number,
): Exclude<Feeling, 'enough'> {
  const luck = random()
  if (species === 'dog') return luck < 0.7 ? 'loves' : 'likes'
  return luck < 0.2 ? 'loves' : luck < 0.6 ? 'likes' : 'hates'
}
