import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { lookValidator } from './lib/look'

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

/** Where a player stands and what they hold, so their partner can see them. */
export const spotValidator = v.object({
  place: v.union(v.literal('flat'), v.literal('stairs'), v.literal('town')),
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  carrying: v.union(v.null(), v.string()),
  // A move, such as "wave". The count goes up each time one starts, so that the
  // same move twice in a row plays twice. The game skips moves it does not know.
  gesture: v.optional(v.object({ id: v.string(), count: v.number() })),
})

export const bellValidator = v.object({ fromFlat: v.number(), at: v.number() })

export default defineSchema({
  users: defineTable({
    // Empty until the player opens or joins a house.
    name: v.optional(v.string()),
    householdId: v.optional(v.id('households')),
    shift: v.optional(shiftValidator),
    spot: v.optional(spotValidator),
    // Missing until the player opens the wardrobe. See lib/look.ts.
    look: v.optional(lookValidator),
    // True while a browser keeps checking in. See presence.ts.
    online: v.optional(v.boolean()),
    seenUntil: v.optional(v.number()),
  }).index('by_householdId', ['householdId']),

  households: defineTable({
    joinCode: v.string(),
    species: speciesValidator,
    petName: v.string(),
    // One of PET_LOOKS. Empty in flats from before there was a choice.
    look: v.optional(v.string()),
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
    // Copied from users, so that neighbours can be shown without reading users:
    // those change with every step a player takes.
    residents: v.optional(v.array(v.id('users'))),
    lit: v.optional(v.boolean()),
    building: v.optional(v.number()),
    flat: v.optional(v.number()),
    // The last ring from a neighbour, and the last ring this flat sent.
    bell: v.optional(bellValidator),
    rangAt: v.optional(v.number()),
    // A cardboard box a neighbour left on the doormat.
    mat: v.optional(v.object({ fromFlat: v.number() })),
  })
    .index('by_joinCode', ['joinCode'])
    .index('by_building_and_flat', ['building', 'flat']),

  events: defineTable({
    householdId: v.id('households'),
    text: v.string(),
    // Negative when money left the wallet, positive when it came in.
    money: v.optional(v.number()),
  }).index('by_householdId', ['householdId']),
})
