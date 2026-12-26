import type { lastReaction as rows } from '../rows/lastReaction.ts'
import type { Reaction } from '../things.ts'
import { definePart } from './part.ts'

export const lastReaction = definePart<Reaction | undefined, typeof rows>({
  toRows: (reaction) => ({
    latest: reaction && {
      result: reaction.kind,
      itemId: reaction.itemId,
      isAtToys: reaction.atToys,
      happenedAt: reaction.at,
    },
  }),
  fromRows: ({ latest: [latest] }) =>
    latest && {
      kind: latest.result,
      itemId: latest.itemId,
      atToys: latest.isAtToys,
      at: latest.happenedAt,
    },
})
