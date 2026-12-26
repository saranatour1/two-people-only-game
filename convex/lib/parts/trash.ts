import { v } from 'convex/values'
import { binValidator, pieceValidator } from '../trash.ts'
import type { Trash } from '../trash.ts'
import { inOrder } from './lists.ts'
import { definePart } from './part.ts'

export const trash = definePart<Trash>()({
  kinds: {
    piece: { name: pieceValidator, position: v.number() },
    mistake: {
      name: pieceValidator,
      bin: binValidator,
      position: v.number(),
    },
    sorting: {
      checkAt: v.optional(v.number()),
      rightInARow: v.optional(v.number()),
      isWarned: v.optional(v.boolean()),
    },
    news: { text: v.string(), happenedAt: v.number() },
  },
  forgets: ['since'],
  toRows: ({ pile = [], wrong = [], checkAt, row, warned, said }) => ({
    piece: pile.map((name, position) => ({ name, position })),
    mistake: wrong.map(({ piece, bin }, position) => ({
      name: piece,
      bin,
      position,
    })),
    sorting: { checkAt, rightInARow: row, isWarned: warned },
    news: said && { text: said.text, happenedAt: said.at },
  }),
  fromRows: ({
    piece: trashPiece,
    mistake: trashMistake,
    sorting: [sorting],
    news: [news],
  }) => ({
    pile: inOrder(trashPiece).map(({ name }) => name),
    wrong: inOrder(trashMistake).map(({ name, bin }) => ({ piece: name, bin })),
    checkAt: sorting?.checkAt,
    row: sorting?.rightInARow,
    warned: sorting?.isWarned,
    said: news && { text: news.text, at: news.happenedAt },
  }),
})
