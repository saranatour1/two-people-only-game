import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { newsValidator } from '../obsessions.ts'
import type { home } from '../obsessions.ts'
import { countRows, countsFrom, inOrder } from './lists.ts'
import { definePart, ofUsers } from './part.ts'

const user = { userId: v.id('users') }

export const obsessions = definePart<Infer<typeof home>>()({
  kinds: {
    current: {
      ...user,
      name: v.string(),
      startedAt: v.number(),
      fedAt: v.number(),
      stockedAt: v.number(),
      swapItemId: v.optional(v.string()),
    },
    collectedPiece: { ...user, itemId: v.string(), count: v.number() },
    pieceForSale: {
      ...user,
      code: v.string(),
      itemId: v.string(),
      money: v.number(),
      isHaggled: v.boolean(),
      endsAt: v.optional(v.number()),
      position: v.number(),
    },
    pieceOnPavement: {
      code: v.string(),
      itemId: v.string(),
      place: v.string(),
    },
    nextPieceOnPavement: { nextAt: v.number() },
    news: {
      ...user,
      name: newsValidator.fields.kind,
      happenedAt: v.number(),
      itemId: v.optional(v.string()),
      text: v.optional(v.string()),
      ownerUserId: v.optional(v.id('users')),
    },
  },
  toRows: ({ players, find, nextFindAt, news }) => {
    const collectors = ofUsers(players, (player) => player)
    return {
      current: collectors.map((one) => ({
        userId: one.userId,
        name: one.obsession,
        startedAt: one.since,
        fedAt: one.fedAt,
        stockedAt: one.stockedAt,
        swapItemId: one.swap,
      })),
      collectedPiece: collectors.flatMap(({ userId, pieces }) =>
        countRows(pieces).map((row) => ({ userId, ...row })),
      ),
      pieceForSale: collectors.flatMap(({ userId, offers }) =>
        offers.map(({ id, piece, price, haggled, until }, position) => ({
          userId,
          code: id,
          itemId: piece,
          money: price,
          isHaggled: haggled,
          endsAt: until,
          position,
        })),
      ),
      pieceOnPavement: find && {
        code: find.id,
        itemId: find.piece,
        place: find.place,
      },
      nextPieceOnPavement:
        nextFindAt === undefined ? undefined : { nextAt: nextFindAt },
      news: news && {
        userId: news.by,
        name: news.kind,
        happenedAt: news.at,
        itemId: news.piece,
        text: news.line,
        ownerUserId: news.owner,
      },
    }
  },
  fromRows: ({
    current: obsession,
    collectedPiece,
    pieceForSale,
    pieceOnPavement: [find],
    nextPieceOnPavement: [next],
    news: [news],
  }) => ({
    players: Object.fromEntries(
      obsession.map((one) => {
        const isTheirs = ({ userId }: { userId: typeof one.userId }) =>
          userId === one.userId
        return [
          one.userId,
          {
            obsession: one.name,
            since: one.startedAt,
            fedAt: one.fedAt,
            pieces: countsFrom(collectedPiece.filter(isTheirs)),
            offers: inOrder(pieceForSale.filter(isTheirs)).map((offer) => ({
              id: offer.code,
              piece: offer.itemId,
              price: offer.money,
              haggled: offer.isHaggled,
              until: offer.endsAt,
            })),
            stockedAt: one.stockedAt,
            swap: one.swapItemId,
          },
        ]
      }),
    ),
    find: find && { id: find.code, piece: find.itemId, place: find.place },
    nextFindAt: next?.nextAt,
    news: news && {
      kind: news.name,
      by: news.userId,
      at: news.happenedAt,
      piece: news.itemId,
      line: news.text,
      owner: news.ownerUserId,
    },
  }),
})
