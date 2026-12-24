import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const home = v.object({
  last: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  toldAt: v.optional(v.number()),
})
export type Home = Infer<typeof home>

const PLATFORM = { x: 2506, z: -4416, reach: 30 }
export const RIDE_EASES_ANGER = 6

const RODE_TOGETHER_WITHIN_MS = 15_000
const SHORTEST_ROUND_MS = 45_000
const DIARY_LINE_EVERY_MS = 6 * 60 * 60_000

export const isAtPlatform = (
  spot: { place: string; x: number; z: number } | null | undefined,
) =>
  spot?.place === 'town' &&
  Math.hypot(spot.x - PLATFORM.x, spot.z - PLATFORM.z) < PLATFORM.reach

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
