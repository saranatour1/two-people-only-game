import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_DAY } from './clock.ts'

const SECOND = 1_000
const MINUTE = 60 * SECOND

export const causeValidator = v.union(
  v.literal('salad'),
  v.literal('train'),
  v.literal('sleepless'),
  v.literal('scratch'),
  v.literal('worn'),
)
export type Cause = Infer<typeof causeValidator>

export const warningsValidator = v.object({
  salad: v.optional(v.number()),
  train: v.optional(v.number()),
  scratch: v.optional(v.number()),
  sleepless: v.optional(v.object({ stage: v.number(), at: v.number() })),
})
export type Warnings = Infer<typeof warningsValidator>

export const sinkingValidator = v.object({
  id: v.string(),
  cause: causeValidator,
  at: v.number(),
  downAt: v.number(),
  until: v.number(),
  help: v.optional(v.object({ by: v.id('users'), at: v.number() })),
})
export type Sinking = Infer<typeof sinkingValidator>

export const lastValidator = v.object({
  id: v.string(),
  cause: causeValidator,
  by: v.id('users'),
  savedBy: v.optional(v.union(v.null(), v.id('users'))),
  who: v.array(v.id('users')),
  seen: v.array(v.id('users')),
  at: v.number(),
  until: v.number(),
  petAway: v.boolean(),
  bill: v.optional(v.number()),
})

export const home = v.object({
  last: v.optional(lastValidator),
  players: v.optional(
    v.record(
      v.id('users'),
      v.object({
        warned: v.optional(warningsValidator),
        sinking: v.optional(sinkingValidator),
        nursedAt: v.optional(v.number()),
        deaths: v.optional(v.number()),
      }),
    ),
  ),
  billedAt: v.optional(v.number()),
  saladAt: v.optional(v.number()),
  coinAt: v.optional(v.number()),
})

export const keeps = v.object({
  health: v.optional(v.number()),
  deaths: v.optional(v.number()),
})

const TIME_TO_READ_WARNING_MS = 2_500
export const DEATH_MS = 10 * MINUTE

const FALLS_AFTER_MS: Record<Exclude<Cause, 'train'>, number> = {
  salad: 25 * SECOND,
  sleepless: 25 * SECOND,
  scratch: 12 * SECOND,
  worn: 12 * SECOND,
}
const DIES_ON_FLOOR_MS = 75 * SECOND
const DIES_ON_FLOOR_ALONE_MS = 15 * SECOND
export const AMBULANCE_ARRIVES_MS = 12 * SECOND
export const HOSPITAL_MS = 3 * MINUTE

export function sinkingFrom(
  cause: Exclude<Cause, 'train'>,
  id: string,
  now: number,
): Sinking {
  const downAt = now + FALLS_AFTER_MS[cause]
  return { id, cause, at: now, downAt, until: downAt + DIES_ON_FLOOR_MS }
}

export const tooLateAt = (now: number, isWatched: boolean) =>
  now + (isWatched ? DIES_ON_FLOOR_MS : DIES_ON_FLOOR_ALONE_MS)

export const LOOKS_ILL_BELOW = 50
export const NURSE_HEALS = 20
export const NURSE_EVERY_MS = 5 * MINUTE

export const canNurse = (
  { health, nursedAt = -Infinity }: { health: number; nursedAt?: number },
  now: number,
) => health <= LOOKS_ILL_BELOW && now - nursedAt >= NURSE_EVERY_MS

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

const HOSPITAL_BILL_EACH = 10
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

export type SaladStage = 'none' | 'fresh' | 'smelly' | 'alive'
const SMELLS_AFTER_MS = 20 * MINUTE
const LIVES_AFTER_MS = 90 * MINUTE
export const SALAD_EVERY_MS = 15 * MINUTE
export const SALAD_HEALS = 10
export const SALAD_HURTS = 30

export function saladStage(saladAt: number, now: number): SaladStage {
  const age = now - saladAt
  if (age < 0) return 'none'
  if (age < SMELLS_AFTER_MS) return 'fresh'
  return age < LIVES_AFTER_MS ? 'smelly' : 'alive'
}

export const saladWarned = (
  warnedAt: number | undefined,
  saladAt: number,
  now: number,
) =>
  warnedAt !== undefined &&
  warnedAt >= saladAt &&
  now - warnedAt >= TIME_TO_READ_WARNING_MS

export const saladKills = (stage: SaladStage, health: number) =>
  stage === 'alive' || (stage === 'smelly' && health <= SALAD_HURTS)

export const COIN = { x: -575, z: 283.4 } as const
export const COIN_MONEY = 2
export const COIN_EVERY_MS = 10 * MINUTE
const COIN_REACH_M = 7
export const nearCoin = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(x - COIN.x, z - COIN.z) <= COIN_REACH_M
const TRAIN_WARNING_COUNTS_MS = 10 * MINUTE

export const TRAIN_EVERY_MS = 45 * SECOND
export const TRAIN_ARRIVES_MS = 9 * SECOND
const RED_MS = 13 * SECOND

export function railwayLight(now: number): { red: boolean; since: number } {
  const since = now % TRAIN_EVERY_MS
  return { red: since < RED_MS, since }
}

export const trainWarned = (warnedAt: number | undefined, now: number) =>
  warnedAt !== undefined && now - warnedAt < TRAIN_WARNING_COUNTS_MS

export const trainKills = (warnedAt: number | undefined, now: number) =>
  warnedAt !== undefined &&
  trainWarned(warnedAt, now) &&
  now - warnedAt >= TIME_TO_READ_WARNING_MS

const SCRATCH_WARNING_COUNTS_MS = 10 * MINUTE

export const scratchWarned = (warnedAt: number | undefined, now: number) =>
  warnedAt !== undefined && now - warnedAt < SCRATCH_WARNING_COUNTS_MS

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

const DOOR_HURTS = 20
export const hurtWithoutKilling = (hurts: number, health: number) =>
  Math.max(0, Math.min(hurts, health - 1))
export const doorHurts = (health: number) =>
  hurtWithoutKilling(DOOR_HURTS, health)

export function sleeplessStage(
  warned: Warnings['sleepless'],
  energyAt: number,
): 1 | 2 | 'dead' {
  const stage = warned && warned.at >= energyAt ? warned.stage : 0
  return stage === 0 ? 1 : stage === 1 ? 2 : 'dead'
}

export const tiredness = (
  warned: Warnings['sleepless'],
  energyAt: number | undefined,
) => (warned && warned.at >= (energyAt ?? 0) ? Math.min(2, warned.stage) : 0)

export const collapseText = (cause: Cause, name: string) =>
  ({
    salad: `${name} lay down on the floor. The potato salad had asked for it.`,
    train: `${name} lay down on the floor.`,
    sleepless: `${name} lay down on the floor, and not on purpose.`,
    scratch: `${name} looked at the scratches and went down.`,
    worn: `${name} said “I am fine” and went down.`,
  })[cause]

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
