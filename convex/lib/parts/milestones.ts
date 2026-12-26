import type { milestones as rows } from '../rows/milestones.ts'
import type { Infer } from 'convex/values'
import type { home } from '../milestones.ts'
import { definePart } from './part.ts'

export const milestones = definePart<Infer<typeof home>, typeof rows>({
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
