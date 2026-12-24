import { v } from 'convex/values'

export const GAME_HOUR = 5 * 60_000
export const GAME_MINUTE = GAME_HOUR / 60
export const GAME_DAY = 24 * GAME_HOUR

export const hourAt = (at: number) => (at / GAME_HOUR) % 24

export const clockValidator = v.object({
  pausedAt: v.optional(v.number()),
})

export const afterPause = (at: number, pausedAt: number, until: number) =>
  at + Math.max(0, until - Math.max(pausedAt, at))

export const broughtCloser = (at: number, now: number, faster: number) =>
  now + (at - now) / faster
