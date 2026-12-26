import { v } from 'convex/values'
import { windowIs } from '../air.ts'
import type { Air } from '../air.ts'
import { definePart } from './part.ts'

export const air = definePart<Air>()({
  kinds: {
    now: {
      window: v.optional(windowIs),
      openedAt: v.optional(v.number()),
      freshWhenOpened: v.optional(v.number()),
      heating: v.optional(v.number()),
      heatedByUserId: v.optional(v.id('users')),
      degrees: v.optional(v.number()),
      fresh: v.optional(v.number()),
      measuredAt: v.optional(v.number()),
    },
    armchair: {
      isAside: v.optional(v.boolean()),
      movedByUserId: v.optional(v.id('users')),
      movedAt: v.optional(v.number()),
    },
    news: {
      userId: v.optional(v.id('users')),
      text: v.string(),
      happenedAt: v.number(),
    },
  },
  toRows: ({
    window,
    opened,
    dial,
    turnedBy,
    measured,
    aside,
    moved,
    said,
  }) => ({
    now: {
      window,
      openedAt: opened?.at,
      freshWhenOpened: opened?.fresh,
      heating: dial,
      heatedByUserId: turnedBy,
      degrees: measured?.degrees,
      fresh: measured?.fresh,
      measuredAt: measured?.at,
    },
    armchair: {
      isAside: aside,
      movedByUserId: moved?.by,
      movedAt: moved?.at,
    },
    news: said && {
      userId: said.by,
      text: said.text,
      happenedAt: said.at,
    },
  }),
  fromRows: ({ now: [now], armchair: [chair], news: [news] }) => ({
    window: now?.window,
    opened:
      now?.openedAt === undefined
        ? undefined
        : { at: now.openedAt, fresh: now.freshWhenOpened ?? 0 },
    dial: now?.heating,
    turnedBy: now?.heatedByUserId,
    measured:
      now?.measuredAt === undefined
        ? undefined
        : {
            at: now.measuredAt,
            degrees: now.degrees ?? 0,
            fresh: now.fresh ?? 0,
          },
    aside: chair?.isAside,
    moved:
      chair?.movedByUserId === undefined
        ? undefined
        : { at: chair.movedAt ?? 0, by: chair.movedByUserId },
    said: news && { text: news.text, at: news.happenedAt, by: news.userId },
  }),
})
