import { v } from 'convex/values'
import { toolValidator } from '../bath.ts'
import type { Bath } from '../bath.ts'
import { placeValidator } from '../care.ts'
import { byUser, definePart, ofUsers } from './part.ts'

const user = { userId: v.id('users') }

export const bath = definePart<Bath>()({
  kinds: {
    wash: {
      ...user,
      endsAt: v.number(),
      wet: v.number(),
      foam: v.number(),
      fear: v.number(),
      measuredAt: v.number(),
      isSoaped: v.boolean(),
      isOut: v.boolean(),
      escapes: v.number(),
    },
    panic: { happenedAt: v.number(), seed: v.number() },
    hand: {
      ...user,
      tool: toolValidator,
      bodyPart: placeValidator,
      happenedAt: v.number(),
    },
    bump: user,
    scratch: { ...user, happenedAt: v.number() },
    coat: {
      waterFear: v.optional(v.number()),
      cleanAt: v.optional(v.number()),
      wet: v.optional(v.number()),
      measuredAt: v.optional(v.number()),
    },
  },
  forgets: ['since'],
  toRows: ({ now, panic, hands, bumped = [], scratch, ...coat }) => ({
    wash: now && {
      userId: now.by,
      endsAt: now.until,
      wet: now.wet,
      foam: now.foam,
      fear: now.fear.level,
      measuredAt: now.fear.at,
      isSoaped: now.soaped,
      isOut: now.out,
      escapes: now.escapes,
    },
    panic: panic && { happenedAt: panic.at, seed: panic.seed },
    hand: ofUsers(hands, ({ tool, place, at }) => ({
      tool,
      bodyPart: place,
      happenedAt: at,
    })),
    bump: bumped.map((userId) => ({ userId })),
    scratch: scratch && { userId: scratch.who, happenedAt: scratch.at },
    coat: {
      waterFear: coat.minds,
      cleanAt: coat.cleanAt,
      wet: coat.damp?.level,
      measuredAt: coat.damp?.at,
    },
  }),
  fromRows: ({
    wash: [now],
    panic: [panic],
    hand,
    bump,
    scratch: [scratch],
    coat: [coat],
  }) => ({
    now: now && {
      by: now.userId,
      until: now.endsAt,
      wet: now.wet,
      foam: now.foam,
      fear: { level: now.fear, at: now.measuredAt },
      soaped: now.isSoaped,
      out: now.isOut,
      escapes: now.escapes,
    },
    panic: panic && { at: panic.happenedAt, seed: panic.seed },
    hands: byUser(hand, ({ tool, bodyPart, happenedAt }) => ({
      tool,
      place: bodyPart,
      at: happenedAt,
    })),
    bumped: bump.map(({ userId }) => userId),
    scratch: scratch && { who: scratch.userId, at: scratch.happenedAt },
    minds: coat?.waterFear,
    cleanAt: coat?.cleanAt,
    damp:
      coat?.wet === undefined
        ? undefined
        : { level: coat.wet, at: coat.measuredAt ?? 0 },
  }),
})
