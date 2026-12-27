import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const GAME_HOUR = 5 * 60_000
export const GAME_MINUTE = GAME_HOUR / 60
export const GAME_DAY = 24 * GAME_HOUR

export const hourAt = (at: number) => (at / GAME_HOUR) % 24

export const clockValidator = v.object({
  pausedAt: v.optional(v.number()),
  aheadMs: v.optional(v.number()),
  racesSince: v.optional(v.number()),
})
export type Clock = Infer<typeof clockValidator>

export const FASTER_ASLEEP = 120

export const gainedSince = (
  clock: Clock | undefined | null,
  since: number,
  now: number,
) =>
  clock?.racesSince === undefined
    ? 0
    : Math.max(0, now - Math.max(clock.racesSince, since)) * (FASTER_ASLEEP - 1)

export const homeTime = (clock: Clock | undefined | null, at: number) =>
  at + (clock?.aheadMs ?? 0) + gainedSince(clock, 0, at)

export const afterPause = (at: number, pausedAt: number, until: number) =>
  at + Math.max(0, until - Math.max(pausedAt, at))

export const broughtCloser = (at: number, now: number, faster: number) =>
  now + (at - now) / faster
