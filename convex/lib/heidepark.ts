import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/** The Heide Park: what a flat keeps about its rides on the roller coaster. */

/** What a flat stores for the Heide Park. Every field must be optional. */
export const home = v.object({
  /** Who got off last, and when. */
  last: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  /** When the diary last said that you rode together. */
  toldAt: v.optional(v.number()),
})
export type Home = Infer<typeof home>

/** The platform of the roller coaster, in metres as in the town. */
const PLATFORM = { x: 2506, z: -4416, reach: 30 }
/** How much anger a ride side by side takes from both. */
export const RIDE_EASES_ANGER = 6

/** Two people in one train get off at the same time, give or take a slow line. */
const RODE_TOGETHER_WITHIN_MS = 15_000
/** No round is as short as this. */
const SHORTEST_ROUND_MS = 45_000
/** One line in the diary is enough for an evening. */
const DIARY_LINE_EVERY_MS = 6 * 60 * 60_000

export const isAtPlatform = (
  spot: { place: string; x: number; z: number } | null | undefined,
) =>
  spot?.place === 'town' &&
  Math.hypot(spot.x - PLATFORM.x, spot.z - PLATFORM.z) < PLATFORM.reach

/**
 * Somebody got off. Says what the flat keeps, and whether they had their partner
 * with them. Null when it does not count, because nobody rides that fast.
 */
export function afterRide(
  { last, toldAt }: Home,
  by: NonNullable<Home['last']>['by'],
  now: number,
): { home: Home; together: boolean; tells: boolean } | null {
  if (last?.by === by && now - last.at < SHORTEST_ROUND_MS) return null
  const together =
    last !== undefined &&
    last.by !== by &&
    now - last.at < RODE_TOGETHER_WITHIN_MS
  const tells = together && now - (toldAt ?? 0) > DIARY_LINE_EVERY_MS
  return {
    home: { last: { by, at: now }, toldAt: tells ? now : toldAt },
    together,
    tells,
  }
}
