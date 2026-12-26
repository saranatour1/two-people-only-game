import { v } from 'convex/values'
import { newsValidator } from '../forum.ts'

const user = { userId: v.id('users') }

export const forum = {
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
}
