import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { FOODS, needLevel } from './catalog.ts'
import type { Need } from './catalog'
import { BIN_IDS, isRight, putInBin } from './trash.ts'
import type { Trash } from './trash'

export const habitValidator = v.union(
  v.literal('feed'),
  v.literal('dishes'),
  v.literal('trash'),
)
export type HabitId = Infer<typeof habitValidator>

export const HABITS: ReadonlyArray<{
  id: HabitId
  price: number
  does: (petName: string) => string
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

export const nightValidator = v.object({
  at: v.number(),
  jobs: v.array(habitValidator),
})
export type Night = Infer<typeof nightValidator>

export const habitsValidator = v.record(v.string(), v.boolean())
export type Habits = Infer<typeof habitsValidator>

export const BEGIN_MS = 30_000
export const BACK_MS = 12_000
export const nightEnds = ({ at, jobs }: Night) =>
  HABITS.reduce((sum, { id, ms }) => sum + (jobs.includes(id) ? ms : 0), at) +
  BACK_MS

export const isWalking = (night: Night | undefined, now: number) =>
  night !== undefined && night.at <= now && now < nightEnds(night)

export const SLIP_CHANCE = 0.25
export const HUNGRY_LEVEL = 35

type Flat = {
  hasPet: boolean
  food: Need
  away?: Readonly<Record<string, number>>
  dirty?: boolean
  trash?: Trash
}

const mealsIn = (away: Readonly<Record<string, number>>) =>
  FOODS.map(({ id }) => id).filter((id) => away[id] > 0)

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
      return (trash.pile ?? []).length > 0
  }
}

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

export function grabbed(
  away: Readonly<Record<string, number>>,
  eats: ReadonlyArray<string>,
  random: () => number,
): string | null {
  const there = mealsIn(away)
  if (there.length === 0) return null
  const good = there.filter((id) => eats.includes(id))
  const slips = random() < SLIP_CHANCE
  return oneOf(slips || good.length === 0 ? there : good, random)
}

export function takenDown(
  trash: Trash,
  now: number,
  random: () => number,
): { trash: Trash; slipped: boolean } {
  const { pile = [] } = trash
  const slipped = pile.length > 0 && random() < SLIP_CHANCE
  const empty = { ...trash, pile: [] }
  if (!slipped) return { trash: empty, slipped }
  const piece = oneOf(pile, random)
  const bin = oneOf(
    BIN_IDS.filter((id) => !isRight(piece, id)),
    random,
  )
  const after = putInBin({ ...empty, pile: [piece] }, piece, bin, now)!
  return { trash: after.trash, slipped }
}
