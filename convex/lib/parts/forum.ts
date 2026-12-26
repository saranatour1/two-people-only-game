import type { forum as rows } from '../rows/forum.ts'
import type { Infer } from 'convex/values'
import type { home } from '../forum.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser, withoutEmpty } from './users.ts'

export const forum = definePart<Infer<typeof home>, typeof rows>({
  toRows: ({ players, rantedAt }) => {
    const everyone = ofUsers(players, (player) => player)
    return {
      member: withoutEmpty(
        everyone.map(({ userId, name, postedAt, commentedAt, hidden }) => ({
          userId,
          name,
          postedAt,
          commentedAt,
          hiddenPostIds: hidden?.length ? hidden : undefined,
        })),
      ),
      news: everyone.flatMap(({ userId, news }) =>
        news
          ? {
              userId,
              what: news.what,
              count: news.count,
              postId: news.postId,
              name: news.from,
            }
          : [],
      ),
      rantAboutFlat:
        rantedAt === undefined ? undefined : { happenedAt: rantedAt },
    }
  },
  fromRows: ({
    member: forumMember,
    news: forumNews,
    rantAboutFlat: [rant],
  }) => ({
    players: forEachUser([forumMember, forumNews], (isTheirs) => {
      const member = forumMember.find(isTheirs)
      const news = forumNews.find(isTheirs)
      return {
        name: member?.name,
        postedAt: member?.postedAt,
        commentedAt: member?.commentedAt,
        hidden: member?.hiddenPostIds,
        news: news && {
          count: news.count,
          what: news.what,
          postId: news.postId,
          from: news.name,
        },
      }
    }),
    rantedAt: rant?.happenedAt,
  }),
})
