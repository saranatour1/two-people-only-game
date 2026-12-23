import { v } from 'convex/values'

/** What a flat stores for the forum. Every field must be optional. */
export const home = v.object({})

/** What a player takes along to their next flat for the forum. */
export const keeps = v.object({})

/** A player or someone from the town. */
export const authorValidator = v.union(
  v.object({ kind: v.literal('player'), id: v.id('users') }),
  v.object({ kind: v.literal('townsperson'), id: v.string() }),
)

const written = {
  author: authorValidator,
  // The name they chose for the forum, not the one they sign in with.
  name: v.string(),
  text: v.string(),
  score: v.number(),
  // One report for each flat, so a pair cannot hide a post by themselves.
  reports: v.array(v.id('households')),
  hidden: v.boolean(),
}

/** One row for each post, comment or vote. */
export const postValidator = v.union(
  v.object({ type: v.literal('post'), ...written }),
  v.object({ type: v.literal('comment'), postId: v.id('posts'), ...written }),
  v.object({
    type: v.literal('vote'),
    // The post or comment it is about.
    votedOn: v.id('posts'),
    author: authorValidator,
    value: v.union(v.literal(1), v.literal(-1)),
  }),
)
