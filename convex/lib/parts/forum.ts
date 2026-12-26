import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { newsValidator } from '../forum.ts'
import type { home } from '../forum.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser, withoutEmpty } from './users.ts'

const user = { userId: v.id('users') }

export const forum = definePart<Infer<typeof home>>()({
  kinds: {
    member: {
      ...user,
      name: v.optional(v.string()),
      postedAt: v.optional(v.number()),
      commentedAt: v.optional(v.number()),
      hiddenPostIds: v.optional(v.array(v.id('posts'))),
    },
    news: {
      ...user,
      what: newsValidator.fields.what,
      count: v.number(),
      postId: v.id('posts'),
      name: v.string(),
    },
    rantAboutFlat: { happenedAt: v.number() },
  },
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
