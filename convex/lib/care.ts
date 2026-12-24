import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_HOUR } from './clock.ts'
import { trickValidator } from './trick.ts'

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
/** How often the boss may call you, as you set it on your phone. */
export const callsValidator = v.union(
  v.literal('never'),
  v.literal('hourly'),
  v.literal('sometimes'),
  v.literal('often'),
)
export type Calls = Infer<typeof callsValidator>

const memory = {
  /** 'hourly' without it. */
  calls: v.optional(callsValidator),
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

/** Where it holds still for a hand. `on` is the furniture or the box under it, if any. */
export const heldSpot = {
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  on: v.optional(
    v.union(v.literal('bed'), v.literal('sofa'), v.literal('box')),
  ),
}
/** Somewhere in the flat, whatever a browser says. */
const within = (value: number, most: number) =>
  Number.isFinite(value) ? Math.max(-most, Math.min(most, value)) : 0
export const heldAt = <T extends { x: number; z: number; turn: number }>(
  spot: T,
): T => ({
  ...spot,
  x: within(spot.x, 7),
  z: within(spot.z, 5),
  turn: within(spot.turn, 10),
})
export const heldValidator = v.object({ ...heldSpot, until: v.number() })

/** Somebody calls the pet. It has heard that, whether it comes or not. */
export const beckonValidator = v.object({
  by: v.id('users'),
  at: v.number(),
  /** Where they were. From there on their steps say where they are. */
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  comes: v.boolean(),
  /** You both called, and it has made its choice. */
  chosen: v.optional(v.boolean()),
})
export type Beckon = Infer<typeof beckonValidator>

/** A cream tube that somebody holds out to it. See treats.ts. */
export const tubeValidator = v.object({
  by: v.id('users'),
  since: v.number(),
  /** Renewed for as long as they do. */
  until: v.number(),
})
export type Tube = Infer<typeof tubeValidator>

/** What a flat stores for looking after the pet. Every field must be optional. */
export const home = v.object({
  affection: v.optional(level),
  patience: v.optional(level),
  // Secret. Never return this from a public query.
  touch: v.optional(v.object({ loves: placeValidator, hates: placeValidator })),
  /** It wants to be left alone until then. */
  crossUntil: v.optional(v.number()),
  lapSince: v.optional(v.number()),
  /** It has just left a lap by itself, and does not come back before then. */
  lapAgainAt: v.optional(v.number()),
  // Somebody strokes it, so it stays there on both screens. The browser of
  // whoever does renews this every few seconds.
  held: v.optional(heldValidator),
  tube: v.optional(tubeValidator),
  /** When it last licked one empty. */
  treatedAt: v.optional(v.number()),
  /** When it last had a whole game with the thread. See thread.ts. */
  chasedAt: v.optional(v.number()),
  /** What it has learned from you. See trick.ts. */
  trick: v.optional(trickValidator),
  beckon: v.optional(beckonValidator),
  // The last stroke, so that the partner sees it too.
  stroke: v.optional(
    v.object({
      by: v.id('users'),
      feels: feelingValidator,
      at: v.number(),
      /** Not much longer. */
      wary: v.optional(v.boolean()),
      /** Where the hand was. */
      place: v.optional(placeValidator),
    }),
  ),
  players: v.optional(
    v.record(
      v.id('users'),
      v.object({
        ...memory,
        strokedAt: v.optional(v.number()),
        call: v.optional(callValidator),
        /** When the boss last called. */
        calledAt: v.optional(v.number()),
        /** A day off: the boss does not call before then. */
        offUntil: v.optional(v.number()),
        /** Called the boss without luck. The next try has to wait. */
        triedUntil: v.optional(v.number()),
      }),
    ),
  ),
})

/** What a player takes along to their next flat for looking after the pet. */
export const keeps = v.object({
  ...memory,
  offUntil: v.optional(v.number()),
  triedUntil: v.optional(v.number()),
})

const SECOND = 1_000
const MINUTE = 60 * SECOND

const between = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value))

// Affection

export const STARTING_AFFECTION = 40
const AFFECTION_LOSS_PER_HOUR = 2

export function affectionAt(stored: Level | undefined, now: number): number {
  if (!stored) return STARTING_AFFECTION
  const hours = Math.max(0, now - stored.at) / GAME_HOUR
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
export const STROKE_EVERY_MS = 600
/** How long it takes until it can be stroked for as long as before. */
const PATIENCE_REFILLS_MS = 3 * MINUTE
/** How long it wants to be left alone. */
export const LEFT_ALONE_MS = 45 * SECOND

/** Below this much patience it shows that it will leave soon. */
const WARY_BELOW = 35
/** How long it waits for a hand, and how often the hand says it is still there. */
export const HOLD_MS = 8 * SECOND
export const HOLD_AGAIN_MS = 5 * SECOND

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
  const back = (Math.max(0, now - stored.at) / PATIENCE_REFILLS_MS) * 100
  return Math.min(100, stored.level + back)
}

/** `random` gives numbers from 0 to 1, as Math.random does. */
export function rollLovedAndHatedPlace(random: () => number): {
  loves: Place
  hates: Place
} {
  const loves = PLACES[Math.floor(random() * PLACES.length)]
  const others = PLACES.filter((place) => place !== loves)
  return { loves, hates: others[Math.floor(random() * others.length)] }
}

/** What one stroke does. The last bit of patience ends in `enough`. */
export function afterStroke(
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
): { feels: Feeling; wary: boolean; patience: Level; affection: Level } {
  const feels =
    place === touch.loves ? 'loves' : place === touch.hates ? 'hates' : 'likes'
  const change = STROKES[feels]
  const left = patienceAt(patience, now) + change.patience
  return {
    feels: left <= 0 ? 'enough' : feels,
    wary: left > 0 && left < WARY_BELOW,
    // Starts again from a little, so the next time is shorter.
    patience: { level: Math.max(0, left), at: now },
    affection: affectionAfter(affection, change.affection, now),
  }
}

// Calling it

/** It comes to you for this long after you called, and stays there. */
export const STAYS_AFTER_CALL_MS = 30 * SECOND
/** When you both call within this time, it has to choose. */
const BOTH_CALL_MS = 8 * SECOND
/** How likely it goes to whoever calls second, if neither had its lap last. */
const GOES_TO_SECOND_CALLER = 0.5
/** What it adds to that to have been picked last, and takes away otherwise. */
const BONUS_FOR_LAST_PICKED = 0.2

/** Whom it is with, or on its way to, because they called. */
export const beckonedBy = (beckon: Beckon | undefined, now: number) =>
  beckon?.comes && now - beckon.at < STAYS_AFTER_CALL_MS ? beckon.by : null

/** Why it stays where it is. */
export const answerValidator = v.union(
  v.literal('comes'),
  v.literal('lap'),
  v.literal('cross'),
  v.literal('stroked'),
  v.literal('partner'),
)
export type Answer = Infer<typeof answerValidator>

/** Whether it comes when `userId` calls. Nearly always, as long as it can. */
export function answerToCall(
  { beckon, crossUntil = 0, held, stroke }: Infer<typeof home>,
  {
    userId,
    onLap,
    lastPicked,
    now,
  }: {
    userId: Beckon['by']
    onLap: boolean
    /** Whose lap it chose last. */
    lastPicked: Beckon['by'] | undefined
    now: number
  },
  random: () => number,
): { answer: Answer; chosen?: true } {
  if (onLap) return { answer: 'lap' }
  if (crossUntil > now) return { answer: 'cross' }
  // Your own hand may still be on it.
  if (held && held.until > now && stroke?.by !== userId)
    return { answer: 'stroked' }
  const other = beckonedBy(beckon, now)
  if (!beckon || !other || other === userId || now - beckon.at > BOTH_CALL_MS)
    return { answer: 'comes' }
  const favoured = !lastPicked
    ? 0
    : lastPicked === userId
      ? BONUS_FOR_LAST_PICKED
      : -BONUS_FOR_LAST_PICKED
  const switches = !beckon.chosen && random() < GOES_TO_SECOND_CALLER + favoured
  return { answer: switches ? 'comes' : 'partner', chosen: true }
}

// On your lap

/** How long you sit before it comes. */
export const CLIMBS_ON_LAP_AFTER_MS = 4 * SECOND
/** Then it has somewhere else to be. Also frees a pet nobody gets up from. */
export const STAYS_ON_LAP_MS = { min: 4 * MINUTE, max: 8 * MINUTE } as const
/** How long it stays away after that. */
export const BACK_ON_LAP_AFTER_MS = 2.5 * MINUTE
export const LAP_JOY = 3
export const LAP_LOST = -8

/**
 * Where people sit on the sofa, as the server hears it from the browser. The
 * same as in src/game/world/seats.ts.
 */
export const SOFA_SEATS = { x: 0.98, z: [1.9, 2.7] } as const
type Spot = {
  place: string
  x: number
  z: number
  gesture?: { id: string }
}
export const sitsOnSofa = (spot: Spot | undefined) =>
  spot !== undefined &&
  spot.place === 'flat' &&
  Boolean(spot.gesture?.id.startsWith('sit')) &&
  SOFA_SEATS.z.some((z) => Math.hypot(spot.x - SOFA_SEATS.x, spot.z - z) < 0.3)

// The boss

export const STARTING_TRUST = 60
/** The least time between two calls. Real minutes, because it is you they annoy. */
const BOSS_CALL_GAPS_MS: Record<Exclude<Calls, 'never'>, number> = {
  hourly: 60 * MINUTE,
  sometimes: 30 * MINUTE,
  often: 10 * MINUTE,
}
/** Whether the boss may call now. */
export const bossMayCall = (
  {
    calls = 'hourly',
    calledAt = 0,
    offUntil = 0,
  }: { calls?: Calls; calledAt?: number; offUntil?: number },
  now: number,
) =>
  calls !== 'never' &&
  offUntil <= now &&
  now - calledAt >= BOSS_CALL_GAPS_MS[calls]
export const RING_MS = 45 * SECOND
/** How long you can still say that you are coming. */
export const TIME_TO_COME_AFTER_ALL_MS = 40 * SECOND
const REMEMBERED = 6
/** You are left alone this long after an excuse that worked. */
export const DAY_OFF_AFTER_EXCUSE_MS = 10 * MINUTE
/** A day off after a call of your own. */
export const DAY_OFF_AFTER_OWN_CALL_MS = 20 * MINUTE
/** After one that did not work. The boss can still call you. */
export const CALL_BOSS_AGAIN_MS = 5 * MINUTE
/** Part of the wage, for being sick. */
export const SICK_PAY_SHARE = 0.3
export const OWN_SICK_PAY = 10
export const FINE = 10
export const TRUST = {
  /** At the end of the shift, not before. */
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
export function chanceBossBelieves({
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
