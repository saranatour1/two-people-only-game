import { v } from 'convex/values'
import type { ObjectType } from 'convex/values'
import { askValidator, whyValidator } from '../family.ts'
import type { Ask, Family } from '../family.ts'
import { definePart } from './part.ts'

const [marry, classes, part] = askValidator.members
const user = { userId: v.id('users') }
const partnerQuestion = {
  ...user,
  code: v.string(),
  question: v.union(marry.fields.kind, classes.fields.kind, part.fields.kind),
  reason: v.optional(whyValidator),
  topEarnerUserId: v.optional(v.id('users')),
}

const askFrom = ({
  userId,
  code,
  question,
  reason,
  topEarnerUserId,
}: ObjectType<typeof partnerQuestion>): Ask | undefined => {
  const asked = { id: code, by: userId }
  switch (question) {
    case 'marry':
      return reason && { ...asked, kind: question, why: reason }
    case 'classes':
      return { ...asked, kind: question, top: topEarnerUserId }
    case 'part':
      return { ...asked, kind: question }
  }
}

export const family = definePart<Family>()({
  kinds: {
    question: partnerQuestion,
    engagement: { reason: whyValidator, happenedAt: v.number() },
    vow: { ...user, happenedAt: v.number() },
    marriage: {
      reason: whyValidator,
      happenedAt: v.number(),
      topEarnerUserId: v.optional(v.id('users')),
    },
    news: {
      text: v.string(),
      happenedAt: v.number(),
      isWedding: v.optional(v.boolean()),
    },
  },
  toRows: ({ ask, engaged, vow, married, news }) => ({
    question: ask && {
      userId: ask.by,
      code: ask.id,
      question: ask.kind,
      reason: ask.kind === 'marry' ? ask.why : undefined,
      topEarnerUserId: ask.kind === 'classes' ? ask.top : undefined,
    },
    engagement: engaged && { reason: engaged.why, happenedAt: engaged.at },
    vow: vow && { userId: vow.by, happenedAt: vow.at },
    marriage: married && {
      reason: married.why,
      happenedAt: married.at,
      topEarnerUserId: married.top,
    },
    news: news && {
      text: news.text,
      happenedAt: news.at,
      isWedding: news.wedding,
    },
  }),
  fromRows: ({
    question: [question],
    engagement: [engagement],
    vow: [vow],
    marriage: [marriage],
    news: [news],
  }) => ({
    ask: question && askFrom(question),
    engaged: engagement && {
      why: engagement.reason,
      at: engagement.happenedAt,
    },
    vow: vow && { by: vow.userId, at: vow.happenedAt },
    married: marriage && {
      why: marriage.reason,
      at: marriage.happenedAt,
      top: marriage.topEarnerUserId,
    },
    news: news && {
      text: news.text,
      at: news.happenedAt,
      wedding: news.isWedding,
    },
  }),
})
