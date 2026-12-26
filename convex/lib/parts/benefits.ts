import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { paperValidator } from '../benefits.ts'
import type { home } from '../benefits.ts'
import { definePart } from './part.ts'

export const benefits = definePart<Infer<typeof home>>()({
  kinds: {
    application: {
      userId: v.id('users'),
      name: v.string(),
      state: paperValidator.fields.state,
      answerAt: v.number(),
      hasObjected: v.optional(v.boolean()),
      reason: v.optional(v.string()),
      nextAt: v.optional(v.number()),
      endsAt: v.optional(v.number()),
    },
    news: { text: v.string(), happenedAt: v.number() },
  },
  toRows: ({ papers = {}, news }) => ({
    application: Object.entries(papers).map(([name, paper]) => ({
      userId: paper.by,
      name,
      state: paper.state,
      answerAt: paper.answerAt,
      hasObjected: paper.objected,
      reason: paper.reason,
      nextAt: paper.nextAt,
      endsAt: paper.endsAt,
    })),
    news: news && { text: news.text, happenedAt: news.at },
  }),
  fromRows: ({ application: benefitApplication, news: [news] }) => ({
    papers: Object.fromEntries(
      benefitApplication.map((row) => [
        row.name,
        {
          state: row.state,
          by: row.userId,
          answerAt: row.answerAt,
          objected: row.hasObjected,
          reason: row.reason,
          nextAt: row.nextAt,
          endsAt: row.endsAt,
        },
      ]),
    ),
    news: news && { text: news.text, at: news.happenedAt },
  }),
})
