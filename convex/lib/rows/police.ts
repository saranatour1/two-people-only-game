import { v } from 'convex/values'
import { visitValidator } from '../police.ts'

const user = { userId: v.id('users') }

export const police = {
  visit: {
    ...user,
    happenedAt: v.number(),
    offenceNames: v.array(v.string()),
    money: v.number(),
    isOpened: v.boolean(),
    excuses: v.array(v.string()),
    failedExcuses: v.number(),
    partnerSaid: visitValidator.fields.partner,
  },
  loudMusic: { ...user, happenedAt: v.number() },
  record: {
    coneCount: v.optional(v.number()),
    wallMarkCount: v.optional(v.number()),
    paintedAt: v.optional(v.number()),
  },
  crime: { ...user, name: v.string(), happenedAt: v.number() },
  news: { ...user, text: v.string(), happenedAt: v.number() },
  jailCell: {
    ...user,
    endsAt: v.number(),
    tunesPlayed: v.number(),
    notes: v.array(v.number()),
    happenedAt: v.number(),
  },
}
