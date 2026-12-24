import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_DAY } from './clock.ts'

/**
 * Ways to die, the warnings before them, and what coming back costs. Nobody
 * dies without having been warned first.
 */

const SECOND = 1_000
const MINUTE = 60 * SECOND

export const causeValidator = v.union(
  v.literal('salad'),
  v.literal('train'),
  v.literal('sleepless'),
  /** By the pet, over a bath. */
  v.literal('scratch'),
  /** Lost the last bit of health in some other way. */
  v.literal('worn'),
)
export type Cause = Infer<typeof causeValidator>

export const warningsValidator = v.object({
  salad: v.optional(v.number()),
  train: v.optional(v.number()),
  scratch: v.optional(v.number()),
  /** How far gone they are: 1 sees things, 2 has already walked into one. */
  sleepless: v.optional(v.object({ stage: v.number(), at: v.number() })),
})
export type Warnings = Infer<typeof warningsValidator>

/** On the way to the floor, or lying on it already. */
export const sinkingValidator = v.object({
  id: v.string(),
  cause: causeValidator,
  /** When it hit them, when their legs give in, and when it is too late. */
  at: v.number(),
  downAt: v.number(),
  until: v.number(),
  /** Who called an ambulance, and when it is there. */
  help: v.optional(v.object({ by: v.id('users'), at: v.number() })),
})
export type Sinking = Infer<typeof sinkingValidator>

export const lastValidator = v.object({
  id: v.string(),
  cause: causeValidator,
  /** Whose fault it was. */
  by: v.id('users'),
  /** Nobody died: help came in time. Null when the neighbours called. */
  savedBy: v.optional(v.union(v.null(), v.id('users'))),
  /** Everyone who died or was saved, and those who have seen how since they came back. */
  who: v.array(v.id('users')),
  seen: v.array(v.id('users')),
  at: v.number(),
  until: v.number(),
  /** Grandma took the pet because of this. */
  petAway: v.boolean(),
  /** Set once they are back. 0 when there was nothing to pay. */
  bill: v.optional(v.number()),
})

/** What a flat stores for dying. Every field must be optional. */
export const home = v.object({
  last: v.optional(lastValidator),
  players: v.optional(
    v.record(
      v.id('users'),
      v.object({
        warned: v.optional(warningsValidator),
        sinking: v.optional(sinkingValidator),
        /** When their partner last looked after them. */
        nursedAt: v.optional(v.number()),
        /** How often they have died. */
        deaths: v.optional(v.number()),
      }),
    ),
  ),
  billedAt: v.optional(v.number()),
  // When the bowl of potato salad was filled, or will be again.
  saladAt: v.optional(v.number()),
  // From when on there is a coin between the rails.
  coinAt: v.optional(v.number()),
})

/** What a player takes along to their next flat for dying. */
export const keeps = v.object({
  health: v.optional(v.number()),
  deaths: v.optional(v.number()),
})

/** A warning counts once there was time to read it. */
const TIME_TO_READ_WARNING_MS = 2_500
/** How long both players are gone. */
export const DEATH_MS = 10 * MINUTE

// Before that

/** How long each cause takes to get somebody to the floor. */
const FALLS_AFTER_MS: Record<Exclude<Cause, 'train'>, number> = {
  salad: 25 * SECOND,
  sleepless: 25 * SECOND,
  scratch: 12 * SECOND,
  worn: 12 * SECOND,
}
/** How long they lie there before it is too late. */
const DIES_ON_FLOOR_MS = 75 * SECOND
/** The same with nobody around who could do something about it. */
const DIES_ON_FLOOR_ALONE_MS = 15 * SECOND
/** What the 112 needs to your door. Soltau is not big. */
export const AMBULANCE_ARRIVES_MS = 12 * SECOND
/** How long somebody stays in hospital who got there in time. */
export const HOSPITAL_MS = 3 * MINUTE

export function sinkingFrom(
  cause: Exclude<Cause, 'train'>,
  id: string,
  now: number,
): Sinking {
  const downAt = now + FALLS_AFTER_MS[cause]
  return { id, cause, at: now, downAt, until: downAt + DIES_ON_FLOOR_MS }
}

/** When it is too late for somebody who hits the floor now. */
export const tooLateAt = (now: number, isWatched: boolean) =>
  now + (isWatched ? DIES_ON_FLOOR_MS : DIES_ON_FLOOR_ALONE_MS)

/** Below this it shows, and a partner can do something about it. */
export const LOOKS_ILL_BELOW = 50
export const NURSE_HEALS = 20
export const NURSE_EVERY_MS = 5 * MINUTE

export const canNurse = (
  { health, nursedAt = -Infinity }: { health: number; nursedAt?: number },
  now: number,
) => health <= LOOKS_ILL_BELOW && now - nursedAt >= NURSE_EVERY_MS

/**
 * How ill somebody looks, from 0 to 1. It starts before anything happens, so
 * that the other one can see it coming.
 */
export function illness(
  {
    health,
    tired,
    sinking,
  }: { health: number; tired: number; sinking?: Sinking | null },
  now: number,
): number {
  const weak =
    health > LOOKS_ILL_BELOW
      ? 0
      : 0.35 + (0.4 * (LOOKS_ILL_BELOW - health)) / LOOKS_ILL_BELOW
  const before = Math.max(weak, [0, 0.4, 0.65][tired] ?? 0.65)
  if (!sinking) return before
  const gone = (now - sinking.at) / (sinking.downAt - sinking.at)
  return Math.max(before, 0.6 + 0.4 * Math.min(1, Math.max(0, gone)))
}

// The hospital

/** What German hospitals really ask for, for each day and person. */
const HOSPITAL_BILL_EACH = 10
/** Enough for the two cheapest foods, one of which every pet eats. */
const LEFT_FOR_PET_FOOD = 7

export function hospitalBill({
  wallet,
  patients,
  billedAt,
  now,
}: {
  wallet: number
  patients: number
  billedAt: number | undefined
  now: number
}): number {
  if (billedAt !== undefined && now - billedAt < GAME_DAY) return 0
  return Math.max(
    0,
    Math.min(patients * HOSPITAL_BILL_EACH, wallet - LEFT_FOR_PET_FOOD),
  )
}

// Grandma's potato salad

export type SaladStage = 'none' | 'fresh' | 'smelly' | 'alive'
const SMELLS_AFTER_MS = 20 * MINUTE
const LIVES_AFTER_MS = 90 * MINUTE
/** How long it takes grandma to bring a new one. */
export const SALAD_EVERY_MS = 15 * MINUTE
export const SALAD_HEALS = 10
export const SALAD_HURTS = 30

export function saladStage(saladAt: number, now: number): SaladStage {
  const age = now - saladAt
  if (age < 0) return 'none'
  if (age < SMELLS_AFTER_MS) return 'fresh'
  return age < LIVES_AFTER_MS ? 'smelly' : 'alive'
}

/** Whether they were warned about this bowl, and not only just now. */
export const saladWarned = (
  warnedAt: number | undefined,
  saladAt: number,
  now: number,
) =>
  warnedAt !== undefined &&
  warnedAt >= saladAt &&
  now - warnedAt >= TIME_TO_READ_WARNING_MS

/** Whether this bowl would be the last one. */
export const saladKills = (stage: SaladStage, health: number) =>
  stage === 'alive' || (stage === 'smelly' && health <= SALAD_HURTS)

// The coin between the rails

export const COIN = { x: -575, z: 283.4 } as const
export const COIN_MONEY = 2
export const COIN_EVERY_MS = 10 * MINUTE
/** Browsers report where you are a moment late. */
const COIN_REACH_M = 7
export const nearCoin = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(x - COIN.x, z - COIN.z) <= COIN_REACH_M
/** A warning at the railway counts for this long. */
const TRAIN_WARNING_COUNTS_MS = 10 * MINUTE

export const TRAIN_EVERY_MS = 45 * SECOND
/** How long after the light turns red the train is there. */
export const TRAIN_ARRIVES_MS = 9 * SECOND
const RED_MS = 13 * SECOND

/**
 * Trains run by the clock, so everybody sees the same one and nothing is sent.
 * `since` is how long the light has been red.
 */
export function railwayLight(now: number): { red: boolean; since: number } {
  const since = now % TRAIN_EVERY_MS
  return { red: since < RED_MS, since }
}

/** Whether a warning is still in their ears, so nobody needs to repeat it. */
export const trainWarned = (warnedAt: number | undefined, now: number) =>
  warnedAt !== undefined && now - warnedAt < TRAIN_WARNING_COUNTS_MS

export const trainKills = (warnedAt: number | undefined, now: number) =>
  warnedAt !== undefined &&
  trainWarned(warnedAt, now) &&
  now - warnedAt >= TIME_TO_READ_WARNING_MS

// Claws

/** How long a scratch stays a warning. */
const SCRATCH_WARNING_COUNTS_MS = 10 * MINUTE

export const scratchWarned = (warnedAt: number | undefined, now: number) =>
  warnedAt !== undefined && now - warnedAt < SCRATCH_WARNING_COUNTS_MS

/**
 * Whether this scratch is the last one. The first never is, and neither is one
 * that came before there was time to read what the first one said.
 */
export const scratchKills = (
  warnedAt: number | undefined,
  { health, hurts, kills }: { health: number; hurts: number; kills: number },
  now: number,
  random: () => number,
) =>
  warnedAt !== undefined &&
  scratchWarned(warnedAt, now) &&
  now - warnedAt >= TIME_TO_READ_WARNING_MS &&
  (health <= hurts || random() < kills)

// No sleep

const DOOR_HURTS = 20
/** What something takes that is only a warning. It never takes the last bit. */
export const hurtWithoutKilling = (hurts: number, health: number) =>
  Math.max(0, Math.min(hurts, health - 1))
export const doorHurts = (health: number) =>
  hurtWithoutKilling(DOOR_HURTS, health)

/**
 * What happens next to someone with no energy left. Warnings from before their
 * energy last changed, by sleep or coffee, are forgotten.
 */
export function sleeplessStage(
  warned: Warnings['sleepless'],
  energyAt: number,
): 1 | 2 | 'dead' {
  const stage = warned && warned.at >= energyAt ? warned.stage : 0
  return stage === 0 ? 1 : stage === 1 ? 2 : 'dead'
}

/** How tired it shows: 0 for not at all, up to 2. */
export const tiredness = (
  warned: Warnings['sleepless'],
  energyAt: number | undefined,
) => (warned && warned.at >= (energyAt ?? 0) ? Math.min(2, warned.stage) : 0)

/** What the diary says when somebody hits the floor. */
export const collapseText = (cause: Cause, name: string) =>
  ({
    salad: `${name} lay down on the floor. The potato salad had asked for it.`,
    train: `${name} lay down on the floor.`,
    sleepless: `${name} lay down on the floor, and not on purpose.`,
    scratch: `${name} looked at the scratches and went down.`,
    worn: `${name} said “I am fine” and went down.`,
  })[cause]

/** What the diary says. It never takes sides. */
export function obituaryText(
  cause: Cause,
  name: string,
  partner: string | null,
): string {
  const how = {
    salad: `${name} ate potato salad that had opinions.`,
    train: `${name} went back for a €${COIN_MONEY} coin. The train did not.`,
    sleepless: `${name} fell asleep standing up, and then stopped standing.`,
    scratch: `${name} tried to finish the bath. The pet finished first.`,
    worn: `${name} said it was only a scratch. It was not.`,
  }[cause]
  return partner ? `${how} ${partner} died too, out of solidarity.` : how
}
