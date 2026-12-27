import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { foodValidator } from './food.ts'

export const offenceValidator = v.object({ kind: v.string(), at: v.number() })
export type Offence = Infer<typeof offenceValidator>

export const playerValidator = v.object({
  deadUntil: v.optional(v.number()),
  hospitalUntil: v.optional(v.number()),
  downAt: v.optional(v.number()),
  jailUntil: v.optional(v.number()),
  shiftEndsAt: v.optional(v.number()),
  asleepSince: v.optional(v.number()),
  health: v.optional(v.number()),
  food: v.optional(foodValidator),
  offences: v.optional(v.array(offenceValidator)),
})

export const home = v.record(v.id('users'), playerValidator)
export type Players = Infer<typeof home>
