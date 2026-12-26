import { v } from 'convex/values'
import {
  beckonValidator,
  callValidator,
  callsValidator,
  feelingValidator,
  heldSpot,
  placeValidator,
} from '../care.ts'

const user = { userId: v.id('users') }
const level = { level: v.number(), measuredAt: v.number() }

export const care = {
  affection: level,
  patience: level,
  touch: { lovedBodyPart: placeValidator, hatedBodyPart: placeValidator },
  times: {
    crossEndsAt: v.optional(v.number()),
    lapStartedAt: v.optional(v.number()),
    lapAgainAt: v.optional(v.number()),
    treatedAt: v.optional(v.number()),
    chasedAt: v.optional(v.number()),
  },
  hold: {
    x: v.number(),
    z: v.number(),
    turn: v.number(),
    furniture: heldSpot.on,
    endsAt: v.number(),
  },
  tube: { ...user, startedAt: v.number(), endsAt: v.number() },
  call: {
    ...user,
    happenedAt: v.number(),
    x: v.number(),
    z: v.number(),
    turn: v.number(),
    isComing: v.boolean(),
    isChosen: beckonValidator.fields.chosen,
  },
  stroke: {
    ...user,
    happenedAt: v.number(),
    feeling: feelingValidator,
    bodyPart: v.optional(placeValidator),
    isWary: v.optional(v.boolean()),
  },
  lastStroke: { ...user, happenedAt: v.number() },
  trick: { progress: v.number(), taughtAt: v.optional(v.number()) },
  trickTeacher: { ...user, progress: v.number() },
  trickLesson: {
    ...user,
    startedAt: v.number(),
    endsAt: v.number(),
    lastLiftPraised: v.optional(v.number()),
    triedAt: v.optional(v.number()),
    isRight: v.optional(v.boolean()),
  },
  trickShow: { ...user, happenedAt: v.number(), isGivingPaw: v.boolean() },
  boss: {
    ...user,
    howOften: v.optional(callsValidator),
    trust: v.optional(v.number()),
    calledAt: v.optional(v.number()),
    dayOffEndsAt: v.optional(v.number()),
    triedEndsAt: v.optional(v.number()),
  },
  bossCall: {
    ...user,
    shift: callValidator.fields.shiftId,
    endsAt: v.number(),
    isCaught: v.optional(v.boolean()),
  },
  bossExcuse: { ...user, name: v.string(), position: v.number() },
}
