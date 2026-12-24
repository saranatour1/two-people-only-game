import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * Lüften and the heating. How warm and how stuffy a flat is follows from what was
 * last changed and how long ago, so nothing has to run while nobody plays.
 */

const SECOND = 1_000
const MINUTE = 60 * SECOND

/** It is always winter out there, in degrees. */
export const OUTSIDE_DEGREES = 4
/** What the numbers on the thermostat stand for. The first only stops the frost. */
export const DIAL = [
  { name: '✱', degrees: 6 },
  { name: '1', degrees: 12 },
  { name: '2', degrees: 16 },
  { name: '3', degrees: 20 },
  { name: '4', degrees: 24 },
  { name: '5', degrees: 28 },
] as const
/** Three, as the landlord recommends. */
const RECOMMENDED_DIAL = 3
const USUAL_FRESH = 0.45

/** How fast the room follows, and how much of the heat stays in it. */
const WINDOW = {
  closed: { warms: 3 * MINUTE, keeps: 1, airs: 14 * MINUTE, fresh: 0 },
  tilted: { warms: 4 * MINUTE, keeps: 0.65, airs: 5 * MINUTE, fresh: 0.6 },
  open: { warms: 1.2 * MINUTE, keeps: 0.15, airs: 0.4 * MINUTE, fresh: 1 },
} as const
export type WindowIs = keyof typeof WINDOW

/** Below this you see your breath. */
export const BREATH_SHOWS_BELOW = 13
/** Below this the glass steams up. */
export const GLASS_STEAMS_UP_BELOW = 0.2
/** Stoßlüften: the air has to need it, and then be good. */
const AIRING_COUNTS_BELOW = 0.55
const GOOD_AIR = 0.8
export const AIRING_HEALS = 5
/** What it costs to heat the street. */
const HEATING_STREET_COSTS_EURO_EVERY = 40 * SECOND
export const MAX_BILL = 3
/** Open for longer than this, and nobody was home to see it. */
const OPEN_WITHOUT_ANYBODY_MS = 30 * MINUTE

const windowValidator = v.union(
  v.literal('closed'),
  v.literal('tilted'),
  v.literal('open'),
)
export const windowIs = windowValidator

/** What a flat stores for its air. Every field must be optional. */
export const home = v.object({
  window: v.optional(windowValidator),
  /** Since it is open all the way, and how fresh it was then. */
  opened: v.optional(v.object({ at: v.number(), fresh: v.number() })),
  /** The number on the thermostat. */
  dial: v.optional(v.number()),
  /** Who turned it last. */
  turnedBy: v.optional(v.id('users')),
  /** Degrees and freshness, from 0 to 1, when one of these last changed. */
  measured: v.optional(
    v.object({ at: v.number(), degrees: v.number(), fresh: v.number() }),
  ),
  /** The armchair stands out of the way of the window. */
  aside: v.optional(v.boolean()),
  moved: v.optional(v.object({ at: v.number(), by: v.id('users') })),
  said: v.optional(
    v.object({
      text: v.string(),
      at: v.number(),
      /** Whoever did it, if they know already. */
      by: v.optional(v.id('users')),
    }),
  ),
})
/** What a player takes along to their next flat for air. */
export const keeps = v.object({})

export type Air = Infer<typeof home>

export const dialOf = ({ dial = RECOMMENDED_DIAL }: Air) => dial
export const windowOf = ({ window = 'closed' }: Air): WindowIs => window
export const isDial = (dial: number) => Object.hasOwn(DIAL, dial)

const towards = (from: number, to: number, ms: number, pace: number) =>
  to + (from - to) * Math.exp(-Math.max(0, ms) / pace)

/** What the flat is like now, in degrees and from 0 for stuffy to 1 for fresh. */
export function airAt(air: Air, now: number) {
  const { warms, keeps: share, airs, fresh } = WINDOW[windowOf(air)]
  const heated = DIAL[dialOf(air)].degrees
  const goal = OUTSIDE_DEGREES + (heated - OUTSIDE_DEGREES) * share
  const before = air.measured ?? { at: now, degrees: goal, fresh: USUAL_FRESH }
  const ms = now - before.at
  return {
    degrees: towards(before.degrees, goal, ms, warms),
    fresh: towards(before.fresh, fresh, ms, airs),
  }
}

/** Changes the window or the heating, from what the air is like at that moment. */
const changed = (air: Air, change: Partial<Air>, now: number): Air => ({
  ...air,
  measured: { at: now, ...airAt(air, now) },
  ...change,
})

export const heated = (air: Air, dial: number, now: number) =>
  changed(air, { dial }, now)

/** What it was good for. Only from closing a window that was open all the way. */
export type Aired = { minutes: number; done: boolean; bill: number }

export function windowTurned(
  air: Air,
  to: WindowIs,
  now: number,
): { air: Air; aired: Aired | null } {
  const { fresh } = airAt(air, now)
  const { opened } = air
  const next = changed(
    air,
    { window: to, opened: to === 'open' ? { at: now, fresh } : undefined },
    now,
  )
  if (windowOf(air) !== 'open' || !opened || to === 'open')
    return { air: next, aired: null }
  const ms = now - opened.at
  const wasted = dialOf(air) > 0 && ms < OPEN_WITHOUT_ANYBODY_MS
  return {
    air: next,
    aired: {
      minutes: Math.round(ms / MINUTE),
      done: opened.fresh < AIRING_COUNTS_BELOW && fresh >= GOOD_AIR,
      bill: wasted
        ? Math.min(MAX_BILL, Math.floor(ms / HEATING_STREET_COSTS_EURO_EVERY))
        : 0,
    },
  }
}

const forHow = (minutes: number) =>
  minutes < 1
    ? 'for a moment'
    : `for ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`

/** For the diary, or null when it is not worth mentioning. */
export function airedLine(name: string, { minutes, done, bill }: Aired) {
  if (bill > 0)
    return `${name} aired the flat with the heating on, and heated the street ${forHow(minutes)}.`
  return done
    ? `${name} aired the flat properly, with the heating off. The whole house approves.`
    : null
}

/** Who turned it, and what the other one had wanted. */
export function heatingLine(
  { name, dial }: { name: string; dial: number },
  before: { name: string; dial: number } | null,
) {
  const to = dial === 0 ? 'off' : `to ${DIAL[dial].name}`
  const theirs =
    before &&
    ` ${before.name} had it ${before.dial === 0 ? 'off' : `at ${DIAL[before.dial].name}`}.`
  return `${name} turned the heating ${to}.${theirs ?? ''}`
}
