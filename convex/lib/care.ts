import { v } from 'convex/values'

/** Where a hand can be on a pet. Each pet loves one place and hates another. */
export const PLACES = ['chin', 'cheeks', 'back', 'belly', 'tail'] as const
export type Place = (typeof PLACES)[number]
export const placeValidator = v.union(
  v.literal('chin'),
  v.literal('cheeks'),
  v.literal('back'),
  v.literal('belly'),
  v.literal('tail'),
)

/** What a stroke does to it. `enough` means that it leaves. */
export const feelingValidator = v.union(
  v.literal('loves'),
  v.literal('likes'),
  v.literal('hates'),
  v.literal('enough'),
)
export type Feeling = 'loves' | 'likes' | 'hates' | 'enough'

/** A level from 0 to 100 at a moment. Everything later is calculated. */
const level = v.object({ level: v.number(), at: v.number() })
type Level = { level: number; at: number }

/** What the boss remembers about a player. */
const memory = {
  trust: v.optional(v.number()),
  /** The latest excuses, newest last. */
  excuses: v.optional(v.array(v.string())),
}

export const callValidator = v.object({
  /** The shift the boss wants done, one of SHIFTS. */
  shiftId: v.union(v.literal('flyers'), v.literal('cafe')),
  /** The boss hangs up. */
  until: v.number(),
  /** An excuse has failed already. There is no second one. */
  caught: v.optional(v.boolean()),
})

/** What a flat stores for looking after the pet. Every field must be optional. */
export const home = v.object({
  affection: v.optional(level),
  patience: v.optional(level),
  // Secret. Never return this from a public query.
  touch: v.optional(v.object({ loves: placeValidator, hates: placeValidator })),
  /** It wants to be left alone until then. */
  crossUntil: v.optional(v.number()),
  lapSince: v.optional(v.number()),
  // The last stroke, so that the partner sees it too.
  stroke: v.optional(
    v.object({
      by: v.id('users'),
      feels: feelingValidator,
      at: v.number(),
    }),
  ),
  players: v.optional(
    v.record(
      v.id('users'),
      v.object({
        ...memory,
        strokedAt: v.optional(v.number()),
        call: v.optional(callValidator),
        /** A day off: the boss does not call before then. */
        offUntil: v.optional(v.number()),
      }),
    ),
  ),
})

/** What a player takes along to their next flat for looking after the pet. */
export const keeps = v.object({
  ...memory,
  offUntil: v.optional(v.number()),
})

const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

const between = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value))

// Affection

export const STARTING_AFFECTION = 40
const AFFECTION_LOSS_PER_HOUR = 2

export function affectionAt(stored: Level | undefined, now: number): number {
  if (!stored) return STARTING_AFFECTION
  const hours = Math.max(0, now - stored.at) / HOUR
  return Math.max(0, stored.level - hours * AFFECTION_LOSS_PER_HOUR)
}

export const affectionAfter = (
  stored: Level | undefined,
  change: number,
  now: number,
): Level => ({
  level: between(affectionAt(stored, now) + change, 0, 100),
  at: now,
})

// Stroking

/** One hand counts this often. Faster ones are left out. */
export const STROKE_MS = 600
/** How long it takes until it can be stroked for as long as before. */
const PATIENCE_BACK_MS = 3 * MINUTE
/** How long it wants to be left alone. */
export const CROSS_MS = 45 * SECOND

const STROKES: Record<
  Exclude<Feeling, 'enough'>,
  { patience: number; affection: number }
> = {
  loves: { patience: -4, affection: 1.5 },
  likes: { patience: -8, affection: 0.5 },
  hates: { patience: -34, affection: -3 },
}

export function patienceAt(stored: Level | undefined, now: number): number {
  if (!stored) return 100
  const back = (Math.max(0, now - stored.at) / PATIENCE_BACK_MS) * 100
  return Math.min(100, stored.level + back)
}

/** `random` gives numbers from 0 to 1, as Math.random does. */
export function rollTouch(random: () => number): {
  loves: Place
  hates: Place
} {
  const loves = PLACES[Math.floor(random() * PLACES.length)]
  const others = PLACES.filter((place) => place !== loves)
  return { loves, hates: others[Math.floor(random() * others.length)] }
}

/** What one stroke does. The last bit of patience ends in `enough`. */
export function stroked(
  {
    patience,
    affection,
    touch,
  }: {
    patience?: Level
    affection?: Level
    touch: { loves: Place; hates: Place }
  },
  place: Place,
  now: number,
): { feels: Feeling; patience: Level; affection: Level } {
  const feels =
    place === touch.loves ? 'loves' : place === touch.hates ? 'hates' : 'likes'
  const change = STROKES[feels]
  const left = patienceAt(patience, now) + change.patience
  return {
    feels: left <= 0 ? 'enough' : feels,
    // Starts again from a little, so the next time is shorter.
    patience: { level: Math.max(0, left), at: now },
    affection: affectionAfter(affection, change.affection, now),
  }
}

// On your lap

/** How long you sit before it comes. */
export const CLIMB_AFTER_MS = 4 * SECOND
/** Then it has somewhere else to be. Also frees a pet nobody gets up from. */
export const LAP_MS = { min: 4 * MINUTE, max: 8 * MINUTE } as const
export const LAP_JOY = 3
export const LAP_LOST = -8

// The boss

export const STARTING_TRUST = 60
export const RING_MS = 45 * SECOND
/** How long you can still say that you are coming. */
export const CAUGHT_MS = 40 * SECOND
const REMEMBERED = 6
/** You are left alone this long after an excuse that worked. */
export const DAY_OFF_MS = 10 * MINUTE
/** After a call of your own, whether it worked or not. */
export const OWN_CALL_MS = 20 * MINUTE
/** Part of the wage, for being sick. */
export const SICK_SHARE = 0.3
export const OWN_SICK_PAY = 10
export const FINE = 10
export const TRUST = {
  came: 8,
  missed: -4,
  believed: -1,
  caught: -10,
  /** There was no pet on your lap at all. */
  lied: -20,
} as const

export const EXCUSES = [
  {
    id: 'lap',
    text: (species: string) => `The ${species} is on my lap.`,
    chance: 0.4,
  },
  { id: 'stomach', text: () => 'It was the fish.', chance: 0.6 },
  { id: 'train', text: () => 'There is a cow on the tracks.', chance: 0.5 },
  {
    id: 'internet',
    text: () => 'The technician comes between 8 and 18.',
    chance: 0.55,
  },
] as const
export type ExcuseId = (typeof EXCUSES)[number]['id']
export const excuseValidator = v.union(
  v.literal('lap'),
  v.literal('stomach'),
  v.literal('train'),
  v.literal('internet'),
)

/**
 * How likely the boss believes it, from 0 to 1. A pet that really is on your
 * lap is hard to argue with. Everything else wears out.
 */
export function believes({
  excuse,
  onLap,
  trust = STARTING_TRUST,
  excuses = [],
}: {
  excuse: ExcuseId
  /** The server's own knowledge, not what the player says. */
  onLap: boolean
  trust?: number
  excuses?: ReadonlyArray<string>
}): number {
  const heard = excuses.filter((one) => one === excuse).length
  const good = (trust - STARTING_TRUST) / 200
  if (excuse === 'lap' && onLap)
    return between(0.97 - heard * 0.03 + Math.min(0, good) / 3, 0.7, 0.97)
  const { chance } = EXCUSES.find(({ id }) => id === excuse)!
  return between(chance - heard * 0.2 + good, 0.05, 0.9)
}

export const trustAfter = (trust: number | undefined, change: number) =>
  between((trust ?? STARTING_TRUST) + change, 0, 100)

export const withExcuse = (
  excuses: ReadonlyArray<string> | undefined,
  excuse: ExcuseId,
) => [...(excuses ?? []), excuse].slice(-REMEMBERED)
