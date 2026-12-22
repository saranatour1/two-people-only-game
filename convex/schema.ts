import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export const needValidator = v.object({ level: v.number(), at: v.number() })

export const speciesValidator = v.union(
  v.literal('cat'),
  v.literal('dog'),
  v.literal('bird'),
  v.literal('fish'),
)

/** What the pet did last, so both players' screens can play the same scene. */
export const reactionValidator = v.object({
  kind: v.union(
    v.literal('loved'),
    v.literal('ate'),
    v.literal('refused'),
    v.literal('played'),
    v.literal('box'),
  ),
  itemId: v.string(),
  at: v.number(),
})

export const deliveryValidator = v.object({
  id: v.string(),
  itemId: v.string(),
  arrivesAt: v.number(),
})

export const shiftValidator = v.object({
  name: v.string(),
  pay: v.number(),
  endsAt: v.number(),
})

export default defineSchema({
  users: defineTable({
    // Empty until the player opens or joins a house.
    name: v.optional(v.string()),
    householdId: v.optional(v.id('households')),
    shift: v.optional(shiftValidator),
  }).index('by_householdId', ['householdId']),

  households: defineTable({
    joinCode: v.string(),
    species: speciesValidator,
    petName: v.string(),
    wallet: v.number(),
    wasted: v.number(),
    needs: v.object({ food: needValidator, fun: needValidator }),
    // Secret. Never return this from a public query.
    tastes: v.object({
      lovedFood: v.string(),
      okayFoods: v.array(v.string()),
      lovedToy: v.string(),
    }),
    // Item ids the players have already tried and seen a reaction to.
    learned: v.array(v.string()),
    inventory: v.record(v.string(), v.number()),
    boxes: v.number(),
    deliveries: v.array(deliveryValidator),
    lastReaction: v.optional(reactionValidator),
  }).index('by_joinCode', ['joinCode']),

  events: defineTable({
    householdId: v.id('households'),
    text: v.string(),
    // Negative when money left the wallet, positive when it came in.
    money: v.optional(v.number()),
  }).index('by_householdId', ['householdId']),
})
