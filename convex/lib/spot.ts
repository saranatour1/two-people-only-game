import { v } from 'convex/values'

export const goingValidator = v.object({
  at: v.number(),
  x: v.number(),
  z: v.number(),
  turn: v.number(),
})

export const placeValidator = v.union(
  v.literal('flat'),
  v.literal('visit'),
  v.literal('stairs'),
  v.literal('town'),
  v.literal('jail'),
  v.literal('store'),
  v.literal('permit-office'),
  v.literal('work-office'),
  v.literal('bowling'),
  v.literal('museum'),
  v.literal('museum-up'),
  v.literal('museum-top'),
)

export const spotValidator = v.object({
  place: placeValidator,
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  carrying: v.union(v.null(), v.string()),
  gesture: v.optional(v.object({ id: v.string(), count: v.number() })),
})
