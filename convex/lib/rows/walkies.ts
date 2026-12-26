import { v } from 'convex/values'
import {
  endsValidator,
  happeningValidator,
  howValidator,
  strangerValidator,
} from '../walkies.ts'

const user = { userId: v.id('users') }
const place = { x: v.number(), z: v.number(), turn: v.number() }

export const walkies = {
  walk: {
    ...user,
    code: v.string(),
    startedAt: v.number(),
    how: howValidator,
    pastEndings: v.array(endsValidator),
    metBismarckAt: v.optional(v.number()),
    lastStranger: v.optional(strangerValidator),
    carriedMs: v.optional(v.number()),
    carriedSince: v.optional(v.number()),
    x: v.optional(v.number()),
    z: v.optional(v.number()),
    movedAt: v.optional(v.number()),
  },
  happening: {
    code: v.string(),
    name: happeningValidator.fields.kind,
    happenedAt: v.number(),
    endsAt: v.number(),
    ...place,
    stranger: v.optional(strangerValidator),
    isLeadTight: v.optional(v.boolean()),
    tries: v.optional(v.number()),
    triedAt: v.optional(v.number()),
    ending: v.optional(endsValidator),
  },
  lostPet: {
    userId: v.optional(v.id('users')),
    code: v.string(),
    happenedAt: v.number(),
    endsAt: v.number(),
    fromX: v.number(),
    fromZ: v.number(),
    hideout: v.number(),
    nearX: v.number(),
    nearZ: v.number(),
    bolts: v.number(),
    witnesses: v.optional(v.array(v.string())),
    askedWitnesses: v.optional(v.array(v.string())),
    nextWitness: v.optional(v.string()),
  },
  slippedOut: { happenedAt: v.number() },
  pile: { ...place, happenedAt: v.number(), position: v.number() },
  moneyDugUp: { startedAt: v.number(), money: v.number() },
  stroll: {
    offeredByUserId: v.optional(v.id('users')),
    offeredAt: v.optional(v.number()),
    leadUserId: v.optional(v.id('users')),
    followUserId: v.optional(v.id('users')),
    handsHeldAt: v.optional(v.number()),
    easedAt: v.optional(v.number()),
  },
  coffeeBreak: {
    drinkerUserIds: v.array(v.id('users')),
    happenedAt: v.number(),
  },
}
