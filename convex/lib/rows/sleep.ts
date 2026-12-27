import { v } from 'convex/values'
import { findKind } from '../sleep.ts'
import { habitValidator } from '../sleepwalk.ts'

const user = { userId: v.id('users') }
const bottles = {
  cans: v.optional(v.number()),
  waterBottles: v.optional(v.number()),
  beerBottles: v.optional(v.number()),
}

export const sleep = {
  energy: { ...user, level: v.number(), measuredAt: v.number() },
  lastSleep: { ...user, startedAt: v.number(), endsAt: v.number() },
  skippedTime: { ...user, skippedMs: v.number() },
  gifts: {
    ...user,
    foundNumbers: v.optional(v.array(v.number())),
    giftNames: v.optional(v.array(findKind)),
  },
  habit: { ...user, name: v.string(), isOn: v.boolean() },
  sleepwalk: {
    ...user,
    startedAt: v.number(),
    jobs: v.array(habitValidator),
  },
  bottleBag: { ...user, ...bottles },
  bottleTrunk: bottles,
  emptyBottleSpot: { name: v.string(), endsAt: v.number() },
  bottleMachine: {
    changeCents: v.optional(v.number()),
    paidSince: v.optional(v.number()),
    paidCents: v.optional(v.number()),
  },
  bedsideGnomes: { count: v.number() },
}
