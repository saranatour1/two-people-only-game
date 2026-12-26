import { v } from 'convex/values'
import { mealValidator } from '../cooking.ts'

const counted = { itemId: v.string(), count: v.number() }
const placed = { itemId: v.string(), position: v.number() }

export const kitchen = {
  stock: counted,
  bag: counted,
  petFood: counted,
  onTable: placed,
  inPan: placed,
  state: {
    hasDirtyPlates: v.optional(v.boolean()),
    isPanGreasy: v.optional(v.boolean()),
    panHotAt: v.optional(v.number()),
    panStirs: v.optional(v.number()),
    panStirredAt: v.optional(v.number()),
    isBowlClean: v.optional(v.boolean()),
    bowlFilledAt: v.optional(v.number()),
  },
  meal: {
    name: v.string(),
    how: mealValidator.fields.how,
    isServed: v.optional(v.boolean()),
    emptyPlates: v.array(v.number()),
  },
  recipe: { name: v.string() },
  news: { text: v.string(), happenedAt: v.number() },
}
