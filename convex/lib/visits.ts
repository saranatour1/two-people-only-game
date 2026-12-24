import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Feeling } from './care.ts'
import type { FoodId } from './kitchen.ts'

const SECOND = 1_000

export const WAITS_AT_DOOR_MS = 60 * SECOND
export const MAX_GUESTS = 4
export const PET_GREETS_AGAIN_MS = 3 * SECOND

export const doorX = (flat: number) => -3.7 + flat * 2.15
const DOORMAT_Z = -1.2
const AT_DOOR = 2.6

export const home = v.object({
  knock: v.optional(
    v.object({
      householdId: v.id('households'),
      flat: v.number(),
      at: v.number(),
    }),
  ),
  guests: v.optional(
    v.array(
      v.object({
        userId: v.id('users'),
        householdId: v.id('households'),
        flat: v.number(),
      }),
    ),
  ),
  rang: v.optional(v.object({ flat: v.number(), at: v.number() })),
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

export const isWaiting = (
  knock: { at: number } | null | undefined,
  now: number,
) => Boolean(knock) && now - knock!.at < WAITS_AT_DOOR_MS

type Spot = { place: string; x: number; z: number }
export const isAtDoor = (spot: Spot | null | undefined, flat: number) =>
  spot?.place === 'stairs' &&
  Math.hypot(spot.x - doorX(flat), spot.z - DOORMAT_Z) < AT_DOOR

export const isGuest = (visits: Visits | undefined, userId: string) =>
  visits?.guests?.some((guest) => guest.userId === userId) ?? false

export function petGreetsStranger(
  species: string,
  random: () => number,
): Exclude<Feeling, 'enough'> {
  const luck = random()
  if (species === 'dog') return luck < 0.7 ? 'loves' : 'likes'
  return luck < 0.2 ? 'loves' : luck < 0.6 ? 'likes' : 'hates'
}
