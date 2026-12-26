import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { home } from '../milestones.ts'
import { definePart } from './part.ts'

export const milestones = definePart<Infer<typeof home>>()({
  kinds: {
    reached: { name: v.string(), happenedAt: v.number() },
    sticker: { name: v.string(), position: v.number() },
  },
  toRows: ({ reached = {}, stuck = [] }) => ({
    reached: Object.entries(reached).map(([name, happenedAt]) => ({
      name,
      happenedAt,
    })),
    sticker: stuck.map((name, position) => ({ name, position })),
  }),
  fromRows: ({ reached: milestone, sticker: milestoneSticker }) => ({
    reached: Object.fromEntries(
      milestone.map(({ name, happenedAt }) => [name, happenedAt]),
    ),
    stuck: [...milestoneSticker]
      .sort((one, other) => one.position - other.position)
      .map(({ name }) => name),
  }),
})
