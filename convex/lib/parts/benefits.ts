import type { benefits as rows } from '../rows/benefits.ts'
import type { Infer } from 'convex/values'
import type { home } from '../benefits.ts'
import { definePart } from './part.ts'

export const benefits = definePart<Infer<typeof home>, typeof rows>({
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
