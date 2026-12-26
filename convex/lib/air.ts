import { v } from 'convex/values'
import type { Infer } from 'convex/values'

const SECOND = 1_000
const MINUTE = 60 * SECOND

export const OUTSIDE_DEGREES = 4
export const DIAL = [
  { name: '✱', degrees: 6 },
  { name: '1', degrees: 12 },
  { name: '2', degrees: 16 },
  { name: '3', degrees: 20 },
  { name: '4', degrees: 24 },
  { name: '5', degrees: 28 },
] as const
const RECOMMENDED_DIAL = 3
const USUAL_FRESH = 0.45

const WINDOW = {
  closed: { warms: 3 * MINUTE, keeps: 1, airs: 14 * MINUTE, fresh: 0 },
  tilted: { warms: 4 * MINUTE, keeps: 0.65, airs: 5 * MINUTE, fresh: 0.6 },
  open: { warms: 1.2 * MINUTE, keeps: 0.15, airs: 0.4 * MINUTE, fresh: 1 },
} as const
export type WindowIs = keyof typeof WINDOW

export const BREATH_SHOWS_BELOW = 13
export const GLASS_STEAMS_UP_BELOW = 0.2
const AIRING_COUNTS_BELOW = 0.55
const GOOD_AIR = 0.8
export const AIRING_HEALS = 5
const HEATING_STREET_COSTS_EURO_EVERY = 40 * SECOND
export const MAX_BILL = 3
const OPEN_WITHOUT_ANYBODY_MS = 30 * MINUTE

const windowValidator = v.union(
  v.literal('closed'),
  v.literal('tilted'),
  v.literal('open'),
)
export const windowIs = windowValidator

export const home = v.object({
  window: v.optional(windowValidator),
  opened: v.optional(v.object({ at: v.number(), fresh: v.number() })),
  dial: v.optional(v.number()),
  turnedBy: v.optional(v.id('users')),
  measured: v.optional(
    v.object({ at: v.number(), degrees: v.number(), fresh: v.number() }),
  ),
  aside: v.optional(v.boolean()),
  moved: v.optional(v.object({ at: v.number(), by: v.id('users') })),
  said: v.optional(
    v.object({
      text: v.string(),
      at: v.number(),
      by: v.optional(v.id('users')),
    }),
  ),
})
export const keeps = v.object({})

export type Air = Infer<typeof home>

export const dialOf = ({ dial = RECOMMENDED_DIAL }: Air) => dial
export const windowOf = ({ window = 'closed' }: Air): WindowIs => window
export const isDial = (dial: number) => Object.hasOwn(DIAL, dial)

const towards = (from: number, to: number, ms: number, pace: number) =>
  to + (from - to) * Math.exp(-Math.max(0, ms) / pace)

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

const changed = (air: Air, change: Partial<Air>, now: number): Air => ({
  ...air,
  measured: { at: now, ...airAt(air, now) },
  ...change,
})

export const heated = (air: Air, dial: number, now: number) =>
  changed(air, { dial }, now)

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
      done:
        dialOf(air) === 0 &&
        opened.fresh < AIRING_COUNTS_BELOW &&
        fresh >= GOOD_AIR,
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

export function airedLine(name: string, { minutes, done, bill }: Aired) {
  if (bill > 0)
    return `${name} aired the flat with the heating on, and heated the street ${forHow(minutes)}.`
  return done
    ? `${name} aired the flat properly, with the heating off. The whole house approves.`
    : null
}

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
