import { v } from 'convex/values'

/** What a flat stores for dying. Every field must be optional. */
export const home = v.object({})

/** What a player takes along to their next flat for dying. */
export const keeps = v.object({})

/** How long both players are gone. */
export const DEATH_MS = 10 * 60_000
