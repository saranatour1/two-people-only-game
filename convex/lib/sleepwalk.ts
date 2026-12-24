import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { FOODS, needLevel } from './catalog.ts'
import type { Need } from './catalog'
import { BIN_IDS, isRight, pileAt, sorted } from './trash.ts'
import type { Trash } from './trash'

/**
 * Habits for the night. Whoever has bought one gets up in their sleep and does
 * that job, once a night, and not always well.
 */

export const habitValidator = v.union(
  v.literal('feed'),
  v.literal('dishes'),
  v.literal('trash'),
)
export type HabitId = Infer<typeof habitValidator>

/** In the order in which they are done. The way to the bins comes last. */
export const HABITS: ReadonlyArray<{
  id: HabitId
  price: number
  /** What the shop says about it. */
  does: (petName: string) => string
  /** How long it takes, with the way there. */
  ms: number
}> = [
  {
    id: 'feed',
    price: 120,
    does: (petName) =>
      `Feeds ${petName} from the cupboard if it is hungry. It does not love you for it.`,
    ms: 22_000,
  },
  {
    id: 'dishes',
    price: 80,
    does: () => 'Washes the plates.',
    ms: 16_000,
  },
  {
    id: 'trash',
    price: 100,
    does: () => 'Sorts the trash into the bins outside.',
    ms: 36_000,
  },
]
export const findHabit = (id: HabitId) =>
  HABITS.find((habit) => habit.id === id)!

/** One walk through the flat, for both browsers to show. */
export const nightValidator = v.object({
  at: v.number(),
  jobs: v.array(habitValidator),
})
export type Night = Infer<typeof nightValidator>

/** The ones somebody has bought, and whether they are switched on. */
export const habitsValidator = v.record(v.string(), v.boolean())
export type Habits = Infer<typeof habitsValidator>

/** How long somebody sleeps before they get up. */
export const BEGIN_MS = 30_000
/** How long the way back to bed takes at most. */
export const BACK_MS = 12_000
/** When everything is done, and they are back in bed. */
export const nightEnds = ({ at, jobs }: Night) =>
  HABITS.reduce((sum, { id, ms }) => sum + (jobs.includes(id) ? ms : 0), at) +
  BACK_MS

export const isWalking = (night: Night | undefined, now: number) =>
  night !== undefined && night.at <= now && now < nightEnds(night)

/** How often a job goes wrong. */
export const SLIP_CHANCE = 0.25
/** At or below this, the pet gets something at night. */
export const HUNGRY_LEVEL = 35

type Flat = {
  /** At home, and not in the tub. */
  hasPet: boolean
  food: Need
  away?: Readonly<Record<string, number>>
  dirty?: boolean
  trash?: Trash
}

/** What there is for a bowl. Nobody squeezes a cream tube in their sleep. */
const mealsIn = (away: Readonly<Record<string, number>>) =>
  FOODS.map(({ id }) => id).filter((id) => away[id] > 0)

/** Whether there is anything to do about a job tonight. */
export function isDue(
  id: HabitId,
  { hasPet, food, away = {}, dirty = false, trash = {} }: Flat,
  now: number,
): boolean {
  switch (id) {
    case 'feed':
      return (
        hasPet &&
        needLevel('food', food, now) <= HUNGRY_LEVEL &&
        mealsIn(away).length > 0
      )
    case 'dishes':
      return dirty
    case 'trash':
      return pileAt(trash, now).pile.length > 0
  }
}

/** What somebody gets up for. `taken` is what their partner is already at. */
export const jobsFor = (
  habits: Habits | undefined,
  flat: Flat,
  now: number,
  taken: ReadonlyArray<HabitId> = [],
): Array<HabitId> =>
  HABITS.map(({ id }) => id).filter(
    (id) => habits?.[id] && !taken.includes(id) && isDue(id, flat, now),
  )

const oneOf = <T>(list: ReadonlyArray<T>, random: () => number): T =>
  list[Math.min(list.length - 1, Math.floor(random() * list.length))]

/**
 * What a sleeping hand takes from the cupboard: something the flat knows the pet
 * eats, unless it slips or there is none. Null when the cupboard is empty.
 */
export function grabbed(
  away: Readonly<Record<string, number>>,
  /** What it eats, as far as anybody has found out. */
  eats: ReadonlyArray<string>,
  random: () => number,
): string | null {
  const there = mealsIn(away)
  if (there.length === 0) return null
  const good = there.filter((id) => eats.includes(id))
  const slips = random() < SLIP_CHANCE
  return oneOf(slips || good.length === 0 ? there : good, random)
}

/**
 * The trash after a night: everything is in a bin, and sometimes one piece is in
 * the wrong one. Nothing done asleep counts for Herr Brammer's row.
 */
export function takenDown(
  trash: Trash,
  now: number,
  random: () => number,
): { trash: Trash; slipped: boolean } {
  const { pile } = pileAt(trash, now)
  const slipped = pile.length > 0 && random() < SLIP_CHANCE
  const empty = { ...trash, pile: [], since: now }
  if (!slipped) return { trash: empty, slipped }
  const piece = oneOf(pile, random)
  const bin = oneOf(
    BIN_IDS.filter((id) => !isRight(piece, id)),
    random,
  )
  const after = sorted({ ...empty, pile: [piece] }, piece, bin, now)!
  return { trash: after.trash, slipped }
}
