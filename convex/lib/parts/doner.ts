import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { orderValidator, shopValidator } from '../doner.ts'
import type { home } from '../doner.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser } from './users.ts'

const user = { userId: v.id('users') }
const { bread, filling, sauces } = orderValidator.fields

export const doner = definePart<Infer<typeof home>>()({
  kinds: {
    inHand: {
      ...user,
      bread,
      filling,
      sauces,
      hasOnions: v.boolean(),
      hasExtra: v.boolean(),
      shop: shopValidator,
      madeAt: v.number(),
    },
    eaten: { ...user, happenedAt: v.number(), hasGarlic: v.boolean() },
    stampCard: {
      count: v.optional(v.number()),
      shop: v.optional(shopValidator),
      happenedAt: v.optional(v.number()),
    },
    news: { text: v.string(), happenedAt: v.number() },
  },
  toRows: ({ players, stamps, last, said }) => {
    const everyone = ofUsers(players, (player) => player)
    return {
      inHand: everyone.flatMap(({ userId, doner: held }) =>
        held
          ? {
              userId,
              bread: held.order.bread,
              filling: held.order.filling,
              sauces: held.order.sauces,
              hasOnions: held.order.onions,
              hasExtra: held.order.extra,
              shop: held.shop,
              madeAt: held.madeAt,
            }
          : [],
      ),
      eaten: everyone.flatMap(({ userId, ate }) =>
        ate ? { userId, happenedAt: ate.at, hasGarlic: ate.garlic } : [],
      ),
      stampCard: {
        count: stamps,
        shop: last?.shop,
        happenedAt: last?.at,
      },
      news: said && { text: said.text, happenedAt: said.at },
    }
  },
  fromRows: ({
    inHand: held,
    eaten: donerEaten,
    stampCard: [card],
    news: [news],
  }) => ({
    players: forEachUser([held, donerEaten], (isTheirs) => {
      const own = held.find(isTheirs)
      const ate = donerEaten.find(isTheirs)
      return {
        doner: own && {
          order: {
            bread: own.bread,
            filling: own.filling,
            sauces: own.sauces,
            onions: own.hasOnions,
            extra: own.hasExtra,
          },
          shop: own.shop,
          madeAt: own.madeAt,
        },
        ate: ate && { at: ate.happenedAt, garlic: ate.hasGarlic },
      }
    }),
    stamps: card?.count,
    last:
      card?.shop === undefined
        ? undefined
        : { shop: card.shop, at: card.happenedAt ?? 0 },
    said: news && { text: news.text, at: news.happenedAt },
  }),
})
