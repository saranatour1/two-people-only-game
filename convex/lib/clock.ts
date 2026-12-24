import { v } from 'convex/values'

/**
 * The time in the game. An hour in there takes five real minutes, so a day
 * takes two hours. What people do with their own hands, such as answering the
 * door, is still measured in real time.
 */
export const GAME_HOUR = 5 * 60_000
export const GAME_MINUTE = GAME_HOUR / 60
export const GAME_DAY = 24 * GAME_HOUR

/** What a clock on the wall says at a moment, from 0 up to 24. */
export const hourAt = (at: number) => (at / GAME_HOUR) % 24

/** Missing in flats from before an hour took five minutes. See convex/clock.ts. */
export const clockValidator = v.object({
  // Since when nobody has been playing. Hunger and tiredness wait for them.
  pausedAt: v.optional(v.number()),
})

/** Moves a stored time forward by as much of a pause as came after it. */
export const afterPause = (at: number, pausedAt: number, until: number) =>
  at + Math.max(0, until - Math.max(pausedAt, at))

/** Brings a stored time closer, so that what runs `faster` now is just as far. */
export const broughtCloser = (at: number, now: number, faster: number) =>
  now + (at - now) / faster
