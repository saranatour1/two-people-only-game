import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const needValidator = v.object({ level: v.number(), at: v.number() })

export const reactionValidator = v.object({
  kind: v.union(
    v.literal('loved'),
    v.literal('ate'),
    v.literal('refused'),
    v.literal('played'),
    v.literal('box'),
  ),
  itemId: v.string(),
  atToys: v.optional(v.boolean()),
  at: v.number(),
})

export const deliveryValidator = v.object({
  id: v.string(),
  itemId: v.string(),
  arrivesAt: v.number(),
})

export const petPlaceValidator = v.union(
  v.object({ at: v.literal('flat') }),
  v.object({ at: v.literal('lap'), userId: v.id('users') }),
  v.object({ at: v.literal('out'), userId: v.id('users') }),
  v.object({ at: v.literal('lost') }),
  v.object({ at: v.literal('grandma') }),
)

export const bellValidator = v.object({ fromFlat: v.number(), at: v.number() })

export const needsValidator = v.object({
  food: needValidator,
  fun: needValidator,
})
export const tastesValidator = v.object({
  lovedFood: v.string(),
  okayFoods: v.array(v.string()),
  lovedToy: v.string(),
})

export type Needs = Infer<typeof needsValidator>
export type Tastes = Infer<typeof tastesValidator>
export type Reaction = Infer<typeof reactionValidator>
export type Delivery = Infer<typeof deliveryValidator>
export type PetPlace = Infer<typeof petPlaceValidator>
