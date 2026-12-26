import { v } from 'convex/values'
import {
  giftValidator,
  grudgeValidator,
  sceneValidator,
  sorryValidator,
} from '../anger.ts'
import { petMoodValidator } from '../petAnger.ts'

const [plain, pillowThrown, hug, gift, show] = sceneValidator.members
const user = { userId: v.id('users') }
const point = { x: v.number(), z: v.number() }
const angerRow = {
  ...user,
  level: v.number(),
  measuredAt: v.number(),
  relievedAt: v.optional(v.number()),
}
const grudge = {
  grudgeId: v.string(),
  reason: grudgeValidator.fields.kind,
  itemId: v.optional(v.string()),
  happenedAt: v.number(),
}

export const anger = {
  atPartner: {
    ...angerRow,
    isSilent: v.optional(v.boolean()),
    apology: v.optional(sorryValidator),
  },
  grudgeAtPartner: { ...user, ...grudge, position: v.number() },
  atPet: angerRow,
  grudgeAtPet: {
    ...user,
    reason: petMoodValidator.fields.grudges.element.fields.kind,
    itemId: v.optional(v.string()),
    happenedAt: v.number(),
    position: v.number(),
  },
  scene: {
    ...user,
    sceneId: v.string(),
    name: v.union(
      ...plain.fields.kind.members,
      pillowThrown.fields.kind,
      hug.fields.kind,
      gift.fields.kind,
      show.fields.kind,
    ),
    gift: v.optional(giftValidator),
    happenedAt: v.number(),
  },
  pillowThrow: { fromX: v.number(), fromZ: v.number(), ...point },
  hugStand: { ...user, ...point, turn: v.number() },
  shownGrudge: grudge,
  openArms: { ...user, happenedAt: v.number() },
  pillowOnFloor: point,
  giftInHand: { ...user, gift: giftValidator },
  flowersInVase: { happenedAt: v.number() },
}
