import { v } from 'convex/values'

export const milestones = {
  reached: { name: v.string(), happenedAt: v.number() },
  sticker: { name: v.string(), position: v.number() },
}
