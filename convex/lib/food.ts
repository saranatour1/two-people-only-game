import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_HOUR } from './clock.ts'

export const MAX_FOOD = 100
export const STARTING_FOOD = 70
export const FOOD_LOSS_PER_HOUR = 4

export const FILLS = {
  dinner: 60,
  badDinner: 30,
  doner: 50,
  salad: 40,
  snack: 30,
  rolls: 20,
  cookie: 10,
} as const

export const foodValidator = v.object({ level: v.number(), at: v.number() })
export type Food = Infer<typeof foodValidator>

export function foodLevel(
  food: Food | undefined | null,
  asleepSince: number | undefined | null,
  now: number,
): number {
  if (!food) return STARTING_FOOD
  const hours = Math.max(0, (asleepSince ?? now) - food.at) / GAME_HOUR
  return Math.max(0, food.level - hours * FOOD_LOSS_PER_HOUR)
}

export const foodAfter = (level: number, change: number) =>
  Math.min(MAX_FOOD, level + change)
